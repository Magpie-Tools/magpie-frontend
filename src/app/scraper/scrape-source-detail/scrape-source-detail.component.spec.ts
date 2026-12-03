import {ComponentFixture, TestBed} from '@angular/core/testing';

import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {RouterTestingModule} from '@angular/router/testing';
import {of, throwError} from 'rxjs';
import {WorkspaceService} from '../../services/workspace.service';
import {SettingsService} from '../../services/settings.service';
import {ScrapeSourceDetailComponent} from './scrape-source-detail.component';
import {ScrapeSourceDetail} from '../../models/ScrapeSourceDetail';
import {ProxyInfo} from '../../models/ProxyInfo';
import {HttpService} from '../../services/http.service';

describe('ScrapeSourceDetailComponent', () => {
  let component: ScrapeSourceDetailComponent;
  let fixture: ComponentFixture<ScrapeSourceDetailComponent>;
  let httpServiceStub: {
    getScrapeSourceDetail: jasmine.Spy;
    getScrapeSourceProxyPage: jasmine.Spy;
    getProxyFilterOptions: jasmine.Spy;
    getProxyTags: jasmine.Spy;
    replaceProxyTags: jasmine.Spy;
    updateScrapeSourceSettings: jasmine.Spy;
    updateScrapeSourceAutoTags: jasmine.Spy;
  };

  beforeEach(async () => {
    const detail: ScrapeSourceDetail = {
      fetch_mode: 'http',
      id: 1,
      url: 'https://example.com',
      added_at: new Date().toISOString(),
      proxy_count: 24,
      alive_count: 14,
      dead_count: 6,
      unknown_count: 4,
      avg_reputation: 68,
      last_proxy_added_at: new Date().toISOString(),
      last_checked_at: new Date().toISOString(),
      reputation_breakdown: {
        good: 8,
        neutral: 7,
        poor: 5,
        unknown: 4,
      }
    };

    httpServiceStub = {
      updateScrapeSourceSettings: jasmine.createSpy('updateScrapeSourceSettings').and.returnValue(of({fetch_mode: 'browser'})),
      updateScrapeSourceAutoTags: jasmine.createSpy('updateScrapeSourceAutoTags').and.returnValue(of({auto_tag_ids: [3]})),
      getScrapeSourceDetail: jasmine.createSpy('getScrapeSourceDetail').and.returnValue(of(detail)),
      getScrapeSourceProxyPage: jasmine.createSpy('getScrapeSourceProxyPage').and.returnValue(of({ proxies: [], total: 0 })),
      getProxyFilterOptions: jasmine.createSpy('getProxyFilterOptions').and.returnValue(of({countries: [], types: [], anonymityLevels: [], tags: []})),
      getProxyTags: jasmine.createSpy('getProxyTags').and.returnValue(of([])),
      replaceProxyTags: jasmine.createSpy('replaceProxyTags').and.returnValue(of([])),
    };

    await TestBed.configureTestingModule({
      imports: [ScrapeSourceDetailComponent, RouterTestingModule],
      providers: [
        {provide: WorkspaceService, useValue: {canOperate: () => true}},
        {provide: SettingsService, useValue: {getUserSettings: () => undefined, userSettings$: of(undefined)}},
        {provide: HttpService, useValue: httpServiceStub},
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({id: '1'})),
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ScrapeSourceDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('saves JavaScript mode for this source and reloads its status', () => {
    httpServiceStub.getScrapeSourceDetail.calls.reset();
    component.setRequiresJavaScript(true);
    expect(httpServiceStub.updateScrapeSourceSettings).toHaveBeenCalledWith(1, 'browser');
    expect(httpServiceStub.getScrapeSourceDetail).toHaveBeenCalledWith(1);
    expect(component.savingFetchMode()).toBeFalse();
  });

  it('preserves the loaded mode after a failed settings update', async () => {
    httpServiceStub.updateScrapeSourceSettings.and.returnValue(throwError(() => new Error('unavailable')));
    const toggle: HTMLElement = fixture.nativeElement.querySelector('app-source-fetch-mode [role="switch"]');
    toggle.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(httpServiceStub.updateScrapeSourceSettings).toHaveBeenCalledWith(1, 'browser');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(component.detail()?.fetch_mode).toBe('http');
    expect(component.savingFetchMode()).toBeFalse();
  });

  it('does not allow viewers to change JavaScript mode', () => {
    spyOn(TestBed.inject(WorkspaceService), 'canOperate').and.returnValue(false);
    component.setRequiresJavaScript(true);
    expect(httpServiceStub.updateScrapeSourceSettings).not.toHaveBeenCalled();
  });

  it('saves and clears automatic source tags without changing proxy assignments', () => {
    component.setAutomaticTagIds([3, 7]);
    expect(httpServiceStub.updateScrapeSourceAutoTags).toHaveBeenCalledWith(1, [3, 7]);
    component.setAutomaticTagIds([]);
    expect(httpServiceStub.updateScrapeSourceAutoTags).toHaveBeenCalledWith(1, []);
    expect(httpServiceStub.replaceProxyTags).not.toHaveBeenCalled();
    expect(component.savingAutoTags()).toBeFalse();
  });

  it('keeps the loaded automatic tags if saving fails', () => {
    const tag = {id: 3, name: 'Trusted', color: '#22C55E'};
    component.detail.update(detail => detail ? {...detail, auto_tags: [tag]} : null);
    httpServiceStub.updateScrapeSourceAutoTags.and.returnValue(throwError(() => new Error('unavailable')));
    component.setAutomaticTagIds([]);
    expect(component.detail()?.auto_tags).toEqual([tag]);
    expect(component.savingAutoTags()).toBeFalse();
  });

  it('does not allow viewers to change automatic tags', () => {
    spyOn(TestBed.inject(WorkspaceService), 'canOperate').and.returnValue(false);
    component.setAutomaticTagIds([3]);
    expect(httpServiceStub.updateScrapeSourceAutoTags).not.toHaveBeenCalled();
  });

  it('shows scraping errors independently of proxy health', () => {
    component.detail.update(detail => detail ? {...detail, last_scrape_status: 'error', last_scrape_error: 'source returned HTTP 503'} : null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.scrape-status').textContent).toContain('Scrape failed');
    expect(fixture.nativeElement.querySelector('.scrape-event__error').textContent).toContain('HTTP 503');
  });

  it('shows the next scrape and provider delay separately from the last result', () => {
    component.detail.update(detail => detail ? {
      ...detail,
      last_scrape_status: 'error',
      last_scrape_error: 'source returned HTTP 429',
      next_scrape_at: '2026-10-21T12:00:00Z',
      scrape_schedule_reason: 'Provider requested a delay with Retry-After',
    } : null);
    fixture.detectChanges();
    const events = fixture.nativeElement.querySelector('.scrape-events').textContent;
    expect(events).toContain('Next scrape');
    expect(events).toContain('2026');
    expect(fixture.nativeElement.querySelector('.source-facts').textContent)
      .toContain('Provider requested a delay with Retry-After');
    expect(fixture.nativeElement.querySelector('.scrape-status').textContent).toContain('Scrape failed');
  });

  it('shows a source that has not been scraped yet', () => {
    const events: HTMLElement = fixture.nativeElement.querySelector('.scrape-events');
    expect(events.textContent).toContain('Waiting for scrape');
    expect(events.textContent).toContain('Not scraped yet');
    expect(events.textContent).toContain('Pending');
    expect(events.querySelector('time')).toBeNull();
    expect(fixture.nativeElement.querySelector('.scrape-stats strong').textContent).toBe('—');
  });

  it('draws one health cell per percent and keeps a single alive proxy visible', () => {
    component.detail.update(detail => detail ? {...detail, proxy_count: 195, alive_count: 1, dead_count: 84, unknown_count: 110} : null);
    fixture.detectChanges();
    const grid: HTMLElement = fixture.nativeElement.querySelector('.share-grid');
    expect(grid.children.length).toBe(100);
    expect(grid.querySelectorAll('.share-cell--alive').length).toBe(1);
    expect(grid.querySelectorAll('.share-cell--dead').length).toBe(43);
    const shares = Array.from(fixture.nativeElement.querySelectorAll('.health-stats small'), (share: Element) => share.textContent);
    expect(shares).toEqual(['1%', '43%', '56%']);
  });

  it('shows the average reputation with the number of rated proxies', () => {
    const panel: HTMLElement = fixture.nativeElement.querySelector('.reputation-panel');
    expect(panel.querySelector('.reputation-ring strong')?.textContent).toBe('68');
    expect(panel.querySelector('.reputation-ring__value--neutral')?.getAttribute('stroke-dasharray')).toBe('68 32');
    expect(panel.textContent).toContain('across 20 rated proxies');
  });

  it('uses the same typography and height for all proxy toolbar buttons', () => {
    const toolbar: HTMLElement = fixture.nativeElement.querySelector('.toolbar-actions');
    const tagButton = toolbar.querySelector('app-proxy-tag-manager > button') as HTMLButtonElement;
    const reference = getComputedStyle(tagButton);
    const buttons = Array.from(toolbar.querySelectorAll<HTMLButtonElement>('.tool-button'));

    expect(buttons.length).toBe(3);
    for (const button of buttons) {
      const style = getComputedStyle(button);
      expect(style.fontSize).withContext(button.textContent?.trim() ?? '').toBe(reference.fontSize);
      expect(style.fontWeight).toBe(reference.fontWeight);
      expect(button.getBoundingClientRect().height).toBeCloseTo(tagButton.getBoundingClientRect().height, 1);
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the proxy status dot when the source payload has an empty lifecycle state', () => {
    const proxy: ProxyInfo = {
      id: 12,
      ip: '192.0.2.12',
      port: 8080,
      estimated_type: 'datacenter',
      response_time: 120,
      country: 'DE',
      anonymity_level: 'elite',
      alive: true,
      latest_check: new Date(),
      state: '' as ProxyInfo['state'],
    };

    component.proxies.set([proxy]);
    component.proxyHasLoaded.set(true);
    component.proxyTotal.set(1);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-proxy-table .status-dot.alive')).not.toBeNull();
  });

  it('reloads the first page with server sort parameters when sorting proxies', () => {
    httpServiceStub.getScrapeSourceProxyPage.calls.reset();
    component.proxyPage.set(3);
    component.proxyPageSize.set(20);

    component.onProxySort({field: 'reputation', order: -1});

    expect(component.proxyPage()).toBe(1);
    expect(component.proxySortField()).toBe('reputation');
    expect(component.proxySortOrder()).toBe(-1);
    expect(httpServiceStub.getScrapeSourceProxyPage).toHaveBeenCalledWith(1, jasmine.objectContaining({
      page: 1,
      rows: 20,
      sortField: 'reputation',
      sortOrder: -1,
    }));
  });

  it('clears proxy sort on the third click of the same column', () => {
    component.proxySortField.set('reputation');
    component.proxySortOrder.set(-1);
    httpServiceStub.getScrapeSourceProxyPage.calls.reset();

    component.onProxyLazyLoad({first: 0, rows: 20, sortField: 'reputation', sortOrder: 1});
    component.onProxySort({field: 'reputation', order: 1});

    expect(component.proxySortField()).toBeNull();
    expect(component.proxySortOrder()).toBeNull();
    expect(httpServiceStub.getScrapeSourceProxyPage).toHaveBeenCalledWith(1, jasmine.objectContaining({
      sortField: null,
      sortOrder: null,
    }));
  });

  it('requests only the optional proxy summaries needed by visible columns', () => {
    component.displayedColumns.set(['alive', 'ip_port', 'reputation']);
    httpServiceStub.getScrapeSourceProxyPage.calls.reset();

    component.onProxySort({field: 'alive', order: 1});

    expect(httpServiceStub.getScrapeSourceProxyPage).toHaveBeenCalledWith(1, jasmine.objectContaining({
      includeHealth: false,
      includeReputation: true,
    }));

    component.displayedColumns.set(['alive', 'ip_port', 'health_overall']);
    component.onProxySort({field: 'health_overall', order: 1});

    expect(httpServiceStub.getScrapeSourceProxyPage).toHaveBeenCalledWith(1, jasmine.objectContaining({
      includeHealth: true,
      includeReputation: false,
    }));
  });
});
