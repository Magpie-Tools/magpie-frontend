import {clearAuthToken, getAuthToken, saveAuthToken} from './auth-token-storage';

describe('auth token storage', () => {
  beforeEach(() => clearAuthToken());
  afterEach(() => clearAuthToken());

  it('stores a non-remembered login for the current tab', () => {
    saveAuthToken('session-token', false);

    expect(window.sessionStorage.getItem('maglane-jwt')).toBe('session-token');
    expect(window.localStorage.getItem('maglane-jwt')).toBeNull();
    expect(getAuthToken()).toBe('session-token');
  });

  it('stores a remembered login across browser sessions', () => {
    window.sessionStorage.setItem('maglane-jwt', 'old-session-token');

    saveAuthToken('remembered-token', true);

    expect(window.sessionStorage.getItem('maglane-jwt')).toBeNull();
    expect(window.localStorage.getItem('maglane-jwt')).toBe('remembered-token');
    expect(getAuthToken()).toBe('remembered-token');
  });

  it('prefers the current tab session if both stores contain a token', () => {
    window.localStorage.setItem('maglane-jwt', 'remembered-token');
    window.sessionStorage.setItem('maglane-jwt', 'current-tab-token');

    expect(getAuthToken()).toBe('current-tab-token');
  });
});
