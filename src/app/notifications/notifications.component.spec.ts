import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { NotificationsComponent, releasePreview } from './notifications.component';
import { ReleaseFeed, ReleaseNote, UpdateNotificationService } from '../services/update-notification.service';
import {provideRouter, Router} from '@angular/router';
import {signal} from '@angular/core';
import {NotificationReadService} from '../services/notification-read.service';

describe('NotificationsComponent', () => {
  let component: NotificationsComponent;
  let fixture: ComponentFixture<NotificationsComponent>;
  let updatesMock: jasmine.SpyObj<UpdateNotificationService>;
  let readIds: ReturnType<typeof signal<Set<string>>>;
  let readStatusKnown: ReturnType<typeof signal<boolean>>;
  let reads: {load: jasmine.Spy; markRead: jasmine.Spy; isUnread: (id: string) => boolean;
    isRead: (id: string) => boolean; hasStatus: (id: string) => boolean; error: ReturnType<typeof signal<boolean>>};
  const release: ReleaseNote = {
    id: 42,
    tagName: 'v2.4.0',
    title: 'Faster route checks',
    body: '## Improved\n\n- Reduced queue overhead',
    htmlUrl: 'https://github.com/maglane-io/maglane/releases/v2.4.0',
    publishedAt: '2026-08-20T10:00:00Z',
    prerelease: false
  };
  const feed: ReleaseFeed = {
    releases: [release],
    latestTag: 'v2.4.0',
    backendBuild: { buildVersion: 'v2.4.0', builtAt: '2026-08-20T09:30:00Z' }
  };

  beforeEach(async () => {
    readIds = signal(new Set<string>());
    readStatusKnown = signal(true);
    reads = {
      load: jasmine.createSpy('load'),
      markRead: jasmine.createSpy('markRead').and.callFake((id: string) => readIds.update(ids => new Set([...ids, id]))),
      isRead: id => readIds().has(id),
      isUnread: id => readStatusKnown() && !readIds().has(id),
      hasStatus: () => readStatusKnown(), error: signal(false),
    };
    updatesMock = jasmine.createSpyObj<UpdateNotificationService>('UpdateNotificationService', [
      'fetchReleaseFeed'
    ]);
    updatesMock.fetchReleaseFeed.and.returnValue(of(feed));

    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [provideRouter([]), { provide: UpdateNotificationService, useValue: updatesMock },
        {provide: NotificationReadService, useValue: reads}]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NotificationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('reports where the installed build sits in the release feed', () => {
    const older: ReleaseNote = {...release, id: 41, tagName: 'v2.3.0'};
    component.allReleases.set([release, older]);

    component.backendBuild.set({buildVersion: 'v2.4.0', builtAt: 'unknown'});
    expect(component.buildStatus()).toEqual({label: 'Up to date', tone: 'current'});

    component.backendBuild.set({buildVersion: '2.3.0', builtAt: 'unknown'});
    expect(component.buildStatus()).toEqual({label: '1 release behind', tone: 'behind'});

    component.backendBuild.set({buildVersion: 'dev', builtAt: 'unknown'});
    expect(component.buildStatus()).toEqual({label: 'Development build', tone: 'unknown'});

    component.backendBuild.set({buildVersion: 'v9.9.9-rc1', builtAt: 'unknown'});
    expect(component.buildStatus()).toEqual({label: 'Unpublished build', tone: 'unknown'});
  });

  it('renders the release overview and archive', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(fixture.nativeElement.querySelector('.unread-count')?.textContent?.trim()).toBe('1');
    expect(fixture.nativeElement.querySelector('.unread-summary span')?.textContent?.trim()).toBe('unread release');
    expect(text).toContain('Faster route checks');
    expect(text).toContain('v2.4.0');
    expect(fixture.nativeElement.querySelectorAll('.archive-row').length).toBe(1);
  });

  it('keeps the release header above the shared error and wires its retry', () => {
    const header = fixture.nativeElement.querySelector('.notifications-context');
    component.status.set({loading: false, error: 'Release feed unavailable'});
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.notifications-context')).toBe(header);
    expect(fixture.nativeElement.querySelectorAll('h1').length).toBe(1);
    const alert = fixture.nativeElement.querySelector('app-page-load-error [role="alert"]');
    expect(alert.textContent).toContain('Release notes could not be loaded');
    expect(alert.textContent).toContain('Release feed unavailable');
    const retry = spyOn(component, 'retry');
    alert.querySelector('button').click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('marks the latest release as read without clearing the archive', () => {
    component.markAllRead();
    fixture.detectChanges();

    expect(reads.markRead).toHaveBeenCalledOnceWith('release-42');
    expect(component.newReleases()).toEqual([]);
    expect(component.latestReadTag()).toBe('v2.4.0');
    expect(component.allReleases()).toEqual([release]);
  });

  it('opens a release and renders its markdown', () => {
    component.openReleaseDialog(release);
    fixture.detectChanges();

    expect(component.releaseDialogVisible()).toBeTrue();
    expect(component.selectedRelease()).toBe(release);
    expect(component.selectedReleaseMarkdown()).toContain('<h2>Improved</h2>');
    expect(component.selectedReleaseMarkdown()).toContain('<li>Reduced queue overhead</li>');
    expect(reads.markRead).toHaveBeenCalledOnceWith('release-42');
  });

  it('uses the shared account receipt without removing the release from the archive', () => {
    readIds.set(new Set(['release-42']));
    fixture.detectChanges();
    expect(component.newReleaseCount()).toBe(0);
    expect(fixture.nativeElement.querySelector('.unread-count')?.textContent?.trim()).toBe('0');
    expect(fixture.nativeElement.querySelectorAll('.archive-row').length).toBe(1);
    expect(component.latestReadTag()).toBe('v2.4.0');
  });

  it('shows unavailable status instead of a false zero and allows retry', () => {
    readStatusKnown.set(false);
    reads.error.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.unread-count')?.textContent?.trim()).toBe('...');
    expect(fixture.nativeElement.textContent).toContain('Read status unavailable');
    expect(fixture.nativeElement.querySelector('.overview-action').disabled).toBeTrue();
    reads.load.calls.reset();
    fixture.nativeElement.querySelector('.overview-card [role="alert"] button').click();
    expect(reads.load).toHaveBeenCalledOnceWith(['release-42']);
  });

  it('opens the release linked by a notification and clears the link when closed', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/?release=42');
    fixture.detectChanges();
    expect(component.selectedRelease()).toEqual(release);
    expect(component.releaseDialogVisible()).toBeTrue();
    component.onReleaseDialogVisibleChange(false);
    await fixture.whenStable();
    expect(router.url).toBe('/');
    expect(component.selectedRelease()).toBeNull();
    await router.navigateByUrl('/?release=42');
    expect(component.releaseDialogVisible()).toBeTrue();
  });

  it('previews release notes as plain text without boilerplate headings', () => {
    expect(releasePreview("## What's Changed\n* Faster checks by [the team](https://example.com) in **#12**\n- Export button"))
      .toBe('Faster checks by the team in #12 · Export button');
    expect(releasePreview('Set `DB_USERNAME=admin` and **DB_PASSWORD**=admin, *then* restart'))
      .toBe('Set DB_USERNAME=admin and DB_PASSWORD=admin, then restart');
    expect(releasePreview('   ')).toBe('No changelog text provided.');
  });
});
