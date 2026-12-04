import {getAuthToken} from '../services/authorization/auth-token-storage';
import {migrateBrowserStorage} from './browser-storage-migration';

describe('migrateBrowserStorage', () => {
  const keys = [
    'magpie-jwt', 'maglane-jwt',
    'magpie.theme', 'maglane.theme',
    'magpie-workspace-id', 'maglane-workspace-id',
    'magpie-return-url', 'maglane-return-url',
  ];

  function clearTestKeys(): void {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      for (const key of keys) {
        storage.removeItem(key);
      }
    }
  }

  beforeEach(clearTestKeys);
  afterEach(clearTestKeys);

  it('keeps a remembered login in local storage', () => {
    window.localStorage.setItem('magpie-jwt', 'remembered-token');

    migrateBrowserStorage();

    expect(getAuthToken()).toBe('remembered-token');
    expect(window.localStorage.getItem('maglane-jwt')).toBe('remembered-token');
    expect(window.sessionStorage.getItem('maglane-jwt')).toBeNull();
    expect(window.localStorage.getItem('magpie-jwt')).toBeNull();
  });

  it('keeps a session login in the current tab', () => {
    window.sessionStorage.setItem('magpie-jwt', 'session-token');

    migrateBrowserStorage();

    expect(getAuthToken()).toBe('session-token');
    expect(window.sessionStorage.getItem('maglane-jwt')).toBe('session-token');
    expect(window.localStorage.getItem('maglane-jwt')).toBeNull();
    expect(window.sessionStorage.getItem('magpie-jwt')).toBeNull();
  });

  it('keeps preferences and the return URL in their original stores', () => {
    window.localStorage.setItem('magpie.theme', 'blue');
    window.localStorage.setItem('magpie-workspace-id', '42');
    window.sessionStorage.setItem('magpie-return-url', '/proxies');

    migrateBrowserStorage();

    expect(window.localStorage.getItem('maglane.theme')).toBe('blue');
    expect(window.localStorage.getItem('maglane-workspace-id')).toBe('42');
    expect(window.sessionStorage.getItem('maglane-return-url')).toBe('/proxies');
    expect(window.localStorage.getItem('magpie.theme')).toBeNull();
    expect(window.localStorage.getItem('magpie-workspace-id')).toBeNull();
    expect(window.sessionStorage.getItem('magpie-return-url')).toBeNull();
  });

  it('preserves an existing new value, including an empty string', () => {
    window.localStorage.setItem('magpie.theme', 'blue');
    window.localStorage.setItem('maglane.theme', '');

    migrateBrowserStorage();

    expect(window.localStorage.getItem('maglane.theme')).toBe('');
    expect(window.localStorage.getItem('magpie.theme')).toBeNull();
  });

  it('makes no storage writes or removals on a second run', () => {
    window.localStorage.setItem('magpie.theme', 'blue');
    window.sessionStorage.setItem('magpie-return-url', '/proxies');
    migrateBrowserStorage();
    const setItem = spyOn(Storage.prototype, 'setItem').and.callThrough();
    const removeItem = spyOn(Storage.prototype, 'removeItem').and.callThrough();

    migrateBrowserStorage();

    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
  });

  it('keeps legacy data if a write fails and still migrates the other store', () => {
    const localStorage = window.localStorage;
    localStorage.setItem('magpie.theme', 'blue');
    window.sessionStorage.setItem('magpie-return-url', '/proxies');
    const setItem = Storage.prototype.setItem;
    spyOn(Storage.prototype, 'setItem').and.callFake(function (this: Storage, key, value) {
      if (this === localStorage) {
        throw new DOMException('Storage is full', 'QuotaExceededError');
      }
      setItem.call(this, key, value);
    });

    migrateBrowserStorage();

    expect(localStorage.getItem('magpie.theme')).toBe('blue');
    expect(localStorage.getItem('maglane.theme')).toBeNull();
    expect(window.sessionStorage.getItem('maglane-return-url')).toBe('/proxies');
    expect(window.sessionStorage.getItem('magpie-return-url')).toBeNull();
  });
});
