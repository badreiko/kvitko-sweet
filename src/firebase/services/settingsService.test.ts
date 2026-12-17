import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  defaultSettings,
  getSiteSettings,
  isFallbackSettings,
  listenSiteSettings,
  loadSiteSettings,
  updateSiteSettings,
} from './settingsService';

const firestore = vi.hoisted(() => ({
  getDoc: vi.fn(),
  onSnapshot: vi.fn(),
  setDoc: vi.fn(),
}));

vi.mock('../config', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: () => 'settings/general',
  deleteField: () => '__delete__',
  getDoc: firestore.getDoc,
  onSnapshot: firestore.onSnapshot,
  setDoc: firestore.setDoc,
  runTransaction: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('settingsService missing document vs read error', () => {
  it('returns an isolated copy when settings/general does not exist so isFallbackSettings is false', async () => {
    firestore.getDoc.mockResolvedValueOnce({ exists: () => false, data: () => undefined });
    const loaded = await loadSiteSettings();
    expect(isFallbackSettings(loaded)).toBe(false);
    expect(loaded).not.toBe(defaultSettings);
    expect(loaded.openingHours).not.toBe(defaultSettings.openingHours);
    expect(loaded.sectionImages).not.toBe(defaultSettings.sectionImages);

    loaded.openingHours.weekdays = 'changed';
    loaded.sectionImages.heroSection = ['mutated.webp'];
    expect(defaultSettings.openingHours.weekdays).toBe('9:00 - 19:00');
    expect(defaultSettings.sectionImages.heroSection).toBeUndefined();

    firestore.onSnapshot.mockImplementationOnce((_ref, onNext) => {
      onNext({ exists: () => false, data: () => undefined });
      return () => undefined;
    });
    const received = vi.fn();
    listenSiteSettings(received);
    expect(received).toHaveBeenCalledOnce();
    expect(isFallbackSettings(received.mock.calls[0][0])).toBe(false);
  });

  it('returns the shared defaultSettings fallback marker only on read errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    firestore.getDoc.mockRejectedValueOnce(new Error('offline'));
    const failed = await getSiteSettings();
    expect(failed).toBe(defaultSettings);
    expect(isFallbackSettings(failed)).toBe(true);

    firestore.onSnapshot.mockImplementationOnce((_ref, _onNext, onError) => {
      onError(new Error('permission-denied'));
      return () => undefined;
    });
    const received = vi.fn();
    listenSiteSettings(received);
    expect(received).toHaveBeenCalledWith(defaultSettings);
    expect(isFallbackSettings(received.mock.calls[0][0])).toBe(true);
  });

  it('writes with setDoc + mergeFields so first save succeeds when the document is missing', async () => {
    firestore.setDoc.mockResolvedValueOnce(undefined);
    await updateSiteSettings({ deliveryEnabled: false, woltUrl: '' });
    expect(firestore.setDoc).toHaveBeenCalledWith(
      'settings/general',
      { deliveryEnabled: false, woltUrl: '' },
      { mergeFields: ['deliveryEnabled', 'woltUrl'] },
    );
  });
});
