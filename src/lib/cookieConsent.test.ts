import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  isSupported: vi.fn(async () => true),
  getAnalytics: vi.fn(() => ({ name: 'analytics' })),
  setAnalyticsCollectionEnabled: vi.fn(),
}));
vi.mock('firebase/analytics', () => sdk);
vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/auth', () => ({ getAuth: () => ({}) }));
vi.mock('firebase/firestore', () => ({ initializeFirestore: () => ({}) }));
vi.mock('firebase/storage', () => ({ getStorage: () => ({}) }));

let stored: string | null;
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  stored = null;
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('localStorage', {
    getItem: () => stored,
    setItem: (_key: string, value: string) => { stored = value; },
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

it('waits for opt-in, disables collection on withdrawal and reuses the instance', async () => {
  const config = await import('@/firebase/config');
  const { setCookieConsent } = await import('./cookieConsent');
  setCookieConsent('declined');
  expect(await config.analytics).toBeNull();
  expect(sdk.isSupported).not.toHaveBeenCalled();
  expect(sdk.getAnalytics).not.toHaveBeenCalled();
  setCookieConsent('accepted');
  const instance = await config.analytics;
  expect(instance).toBeTruthy();
  setCookieConsent('declined');
  expect(sdk.setAnalyticsCollectionEnabled).toHaveBeenLastCalledWith(instance, false);
  setCookieConsent('accepted');
  expect(sdk.setAnalyticsCollectionEnabled).toHaveBeenLastCalledWith(instance, true);
  expect(sdk.getAnalytics).toHaveBeenCalledTimes(1);
});

it('honours saved consent and a withdrawal from another tab', async () => {
  stored = 'accepted';
  const config = await import('@/firebase/config');
  const instance = await config.analytics;
  expect(instance).toBeTruthy();
  stored = 'declined';
  window.dispatchEvent(Object.assign(new Event('storage'), { key: 'cookieConsent' }));
  expect(sdk.setAnalyticsCollectionEnabled).toHaveBeenCalledWith(instance, false);
});

it('checks consent again when the support check resolves', async () => {
  const config = await import('@/firebase/config');
  const { setCookieConsent } = await import('./cookieConsent');
  setCookieConsent('accepted');
  const pending = config.analytics;
  setCookieConsent('declined');
  expect(await pending).toBeNull();
  expect(sdk.getAnalytics).not.toHaveBeenCalled();
});
