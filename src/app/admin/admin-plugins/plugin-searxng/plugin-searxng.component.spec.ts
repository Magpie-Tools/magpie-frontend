import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {BehaviorSubject, of, throwError} from 'rxjs';
import {parseEngines, parseQueries, PluginSearXNGComponent, SEARXNG_DEFAULTS} from './plugin-searxng.component';
import {SettingsService} from '../../../services/settings.service';
import {HttpService} from '../../../services/http.service';
import {NotificationService} from '../../../services/notification-service.service';
import {GlobalSettings, SearXNGStatus, SearXNGWorkspace} from '../../../models/GlobalSettings';

const idleStatus: SearXNGStatus = {
  enabled: false, active: false, base_url: '', target_workspace_id: 0, interval_minutes: 360,
  max_active_sources: 100, active_discovered_sources: 0, pruned_discovered_sources: 0, in_cooldown_sources: 0,
  last_status: 'idle', last_error: '', last_run_at: null, next_run_at: null, last_queries_run: 0,
  last_candidates_found: 0, last_sources_added: 0, last_sources_pruned: 0, total_sources_added: 0, total_sources_pruned: 0
};

const workspaces: SearXNGWorkspace[] = [
  {id: 7, name: 'Discovery', personal: false, tags: [{id: 3, name: 'searxng', color: '#3B82F6'}]},
  {id: 9, name: 'Admin', personal: true, tags: [{id: 5, name: 'mine', color: '#64748B'}]}
];

const activeSettings = {
  ...SEARXNG_DEFAULTS, enabled: true, base_url: 'http://searxng:8080', target_workspace_id: 7, auto_tag_ids: [3]
};

describe('PluginSearXNGComponent', () => {
  let fixture: ComponentFixture<PluginSearXNGComponent>;
  let component: PluginSearXNGComponent;
  let settings$: BehaviorSubject<GlobalSettings | undefined>;
  let save: jasmine.Spy;
  let status: jasmine.Spy;
  let run: jasmine.Spy;
  let notification: {showSuccess: jasmine.Spy; showError: jasmine.Spy};

  beforeEach(async () => {
    settings$ = new BehaviorSubject<GlobalSettings | undefined>({plugins: {}} as GlobalSettings);
    save = jasmine.createSpy('saveGlobalSettings').and.returnValue(of({message: 'Saved'}));
    status = jasmine.createSpy('getSearXNGStatus').and.returnValue(of(idleStatus));
    run = jasmine.createSpy('runSearXNG').and.returnValue(of({status: 'started'}));
    notification = {showSuccess: jasmine.createSpy('showSuccess'), showError: jasmine.createSpy('showError')};
    await TestBed.configureTestingModule({
      imports: [PluginSearXNGComponent],
      providers: [provideRouter([]),
        {provide: SettingsService, useValue: {settings$, saveGlobalSettings: save}},
        {provide: HttpService, useValue: {
          getSearXNGStatus: status,
          runSearXNG: run,
          getSearXNGWorkspaces: jasmine.createSpy('getSearXNGWorkspaces').and.returnValue(of(workspaces))
        }},
        {provide: NotificationService, useValue: notification}
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(PluginSearXNGComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('starts from the backend defaults on a backend that has no SearXNG settings yet', () => {
    expect(component.form.controls.enabled.value).toBeFalse();
    expect(component.form.controls.respect_robots_txt.value).toBeTrue();
    expect(component.form.controls.github_token.value).toBe('');
    expect(component.form.controls.time_range.value).toBe('');
    expect(component.form.controls.pages_per_query.value).toBe(2);
    expect(parseQueries(component.form.controls.queries.value)).toEqual(SEARXNG_DEFAULTS.queries);
    expect(component.form.controls.request_timeout_seconds.value).toBe(15);
    expect(component.state()).toEqual({tone: 'off', label: 'Off'});
    expect(component.runBlockedReason).toContain('Turn the plugin on');
  });

  it('requires a URL, a target workspace and a query while enabled', () => {
    component.form.patchValue({enabled: true, queries: ''});
    expect(component.blockedReason).toContain('SearXNG URL');
    component.form.patchValue({base_url: 'http://searxng:8080'});
    expect(component.blockedReason).toContain('target workspace');
    component.form.patchValue({target_workspace_id: 7});
    expect(component.blockedReason).toContain('search query');
    component.form.patchValue({queries: 'proxy list'});
    expect(component.invalid()).toBeFalse();
  });

  it('rejects URLs the backend would reject', () => {
    for (const url of ['ftp://searxng', 'http://user:pw@searxng', 'http://searxng/?q=1', 'searxng']) {
      component.form.patchValue({base_url: url});
      expect(component.form.controls.base_url.invalid).withContext(url).toBeTrue();
    }
    component.form.patchValue({base_url: 'http://10.0.0.5:8080/searxng/'});
    expect(component.form.controls.base_url.valid).toBeTrue();
  });

  it('validates query, engine, and GitHub token limits', () => {
    component.form.patchValue({queries: Array.from({length: 21}, (_, i) => `q${i}`).join('\n')});
    expect(component.queriesError).toContain('at most 20');
    component.form.patchValue({queries: 'x'.repeat(257)});
    expect(component.queriesError).toContain('256 characters');
    component.form.patchValue({queries: 'ok', engines: 'google, bing!'});
    expect(component.enginesError).toContain('letters');
    expect(parseEngines(' Google, bing ,google,')).toEqual(['google', 'bing']);

    component.form.patchValue({engines: '', github_token: 'x'.repeat(513)});
    expect(component.githubTokenError).toContain('512 characters');
    expect(component.blockedReason).toContain('512 characters');
    component.form.patchValue({github_token: 'ghp_abc def'});
    expect(component.githubTokenError).toContain('spaces or control characters');
    component.form.patchValue({github_token: '  github_pat_valid_123  '});
    expect(component.form.controls.github_token.valid).toBeTrue();
  });

  it('saves normalized settings with the timeout in milliseconds, robots.txt preference, and trimmed GitHub token', () => {
    component.form.patchValue({
      enabled: true, base_url: ' http://searxng:8080/ ', target_workspace_id: 7, auto_tag_ids: [3],
      queries: ' proxy list \n\nproxy list\nsocks5 txt', engines: 'Google, bing', request_timeout_seconds: 20,
      respect_robots_txt: false, github_token: '  github_pat_example_123  '
    });
    component.form.controls.respect_robots_txt.markAsDirty();
    component.form.controls.github_token.markAsDirty();
    expect(component.unsavedSummary).toContain('robots.txt check');
    expect(component.unsavedSummary).toContain('GitHub token');
    component.onSubmit();
    expect(save).toHaveBeenCalledWith({plugins: {searxng: jasmine.objectContaining({
      enabled: true, base_url: 'http://searxng:8080', target_workspace_id: 7, auto_tag_ids: [3],
      queries: ['proxy list', 'socks5 txt'], engines: ['google', 'bing'], request_timeout_ms: 20000,
      respect_robots_txt: false, github_token: 'github_pat_example_123'
    })}});
    expect(component.form.pristine).toBeTrue();
  });

  it('preserves explicit values and defaults missing respect_robots_txt and github_token from older backends', () => {
    settings$.next({plugins: {searxng: {...activeSettings, respect_robots_txt: false, github_token: 'ghp_saved'}}} as unknown as GlobalSettings);
    expect(component.form.controls.respect_robots_txt.value).toBeFalse();
    expect(component.form.controls.github_token.value).toBe('ghp_saved');

    const withoutNewFields = {...activeSettings} as Partial<typeof activeSettings>;
    delete withoutNewFields.respect_robots_txt;
    delete withoutNewFields.github_token;
    settings$.next({plugins: {searxng: withoutNewFields}} as unknown as GlobalSettings);
    expect(component.form.controls.respect_robots_txt.value).toBeTrue();
    expect(component.form.controls.github_token.value).toBe('');
  });

  it('drops tags that do not belong to a newly chosen workspace', () => {
    settings$.next({plugins: {searxng: activeSettings}} as unknown as GlobalSettings);
    expect(component.tagOptions().map(tag => tag.id)).toEqual([3]);
    component.form.controls.target_workspace_id.setValue(9);
    expect(component.form.controls.auto_tag_ids.value).toEqual([]);
    expect(component.tagOptions().map(tag => tag.id)).toEqual([5]);
  });

  it('shows a saved target that no longer qualifies', () => {
    settings$.next({plugins: {searxng: {...activeSettings, target_workspace_id: 42, auto_tag_ids: []}}} as unknown as GlobalSettings);
    expect(component.targetIneligible()).toBeTrue();
    expect(component.workspaceOptions()[0]).toEqual({id: 42, label: 'Workspace #42 (no longer admin-only)'});
  });

  it('reports a blacklisted URL from the save response', () => {
    save.and.returnValue(throwError(() => ({status: 400, error: {
      error: 'One or more configured URLs are not allowed', blocked_websites: {searxng_base_url: ['http://searxng:8080']}
    }})));
    component.form.patchValue({base_url: 'http://searxng:8080'});
    component.form.markAsDirty();
    component.onSubmit();
    expect(notification.showError).toHaveBeenCalledWith('The SearXNG URL is on the website blacklist.');
    expect(component.form.dirty).toBeTrue();
  });

  describe('run now', () => {
    beforeEach(() => jasmine.clock().install());
    afterEach(() => jasmine.clock().uninstall());

    it('polls until the run is recorded', () => {
      settings$.next({plugins: {searxng: activeSettings}} as unknown as GlobalSettings);
      expect(component.runBlockedReason).toBe('');

      component.runNow();
      expect(run).toHaveBeenCalledTimes(1);
      expect(component.running()).toBeTrue();

      jasmine.clock().tick(5000);
      expect(component.running()).toBeTrue();

      status.and.returnValue(of({...idleStatus, last_status: 'success', last_run_at: '2026-11-30T10:00:00Z', last_sources_added: 4}));
      jasmine.clock().tick(5000);
      expect(component.running()).toBeFalse();
      expect(component.status()?.last_sources_added).toBe(4);
    });

    it('follows a run another admin already started', () => {
      settings$.next({plugins: {searxng: activeSettings}} as unknown as GlobalSettings);
      run.and.returnValue(throwError(() => ({status: 409, error: {error: 'run in progress'}})));
      component.runNow();
      expect(component.running()).toBeTrue();
      expect(notification.showError).not.toHaveBeenCalled();
    });
  });

  it('does not run with unsaved changes', () => {
    settings$.next({plugins: {searxng: activeSettings}} as unknown as GlobalSettings);
    component.form.patchValue({interval_minutes: 60});
    component.form.markAsDirty();
    expect(component.runBlockedReason).toContain('Save or discard');
    component.runNow();
    expect(run).not.toHaveBeenCalled();
  });

  it('keeps unsaved edits when another settings snapshot arrives', () => {
    component.form.patchValue({base_url: 'http://draft:8080'});
    component.form.markAsDirty();
    settings$.next({plugins: {searxng: activeSettings}} as unknown as GlobalSettings);
    expect(component.form.controls.base_url.value).toBe('http://draft:8080');
  });
});
