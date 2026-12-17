import { describe, expect, it, vi } from 'vitest';
import { defaultSettings, publishHome, type SiteSettings } from '@/firebase/services/settingsService';
import { homeDraft, restoreHomeDraft, publicationUpdate } from './homeDraft';
import { configureTheme, defaultPresentation, prepareCalendar, prepareTheme, selectHomeTheme, themePreviews } from './homePreview';
import { heroSceneOf, resolveHeroTheme, SEASON_PERIODS } from './heroTheme';

const store = vi.hoisted(() => ({ current: {} as Partial<SiteSettings>, write: vi.fn() }));
vi.mock('@/firebase/config', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: () => 'settings/general',
  runTransaction: (_db: unknown, run: (transaction: unknown) => unknown) => run({
    get: async () => ({ data: () => store.current }),
    set: store.write,
  }),
}));

const draft = { ...defaultSettings, ...homeDraft({}), deliveryEnabled: false };
const cases = [
  ['spring', 'spring-basket', '03-12'], ['summer', 'summer-pitcher', '06-01'],
  ['autumn', 'autumn-vase', '09-14'], ['winter', 'winter-box', '02-29'],
  ['christmas', 'christmas-box', '12-10'], ['halloween', 'witch-hat', '10-31'],
] as const;

describe('home publication', () => {
  it.each(cases)('keeps %s selection, animation, layout and pins through an isolated transaction', async (id, scene, day) => {
    const original = structuredClone(draft);
    const calendar = prepareCalendar(draft);
    const selected = selectHomeTheme({ ...draft, heroSettings: calendar }, id);
    expect(selected).toMatchObject({ mode: 'manual', selectedTheme: id, holidaysEnabled: false });
    expect(resolveHeroTheme(selected, {}, new Date('2028-12-24T12:00Z')).themeId).toBe(id);
    const choice = { ...defaultPresentation(id), pins: ['manual', 'second'] };
    const heroSettings = configureTheme(selected, id, choice);
    store.write.mockClear();
    store.current = { ...draft, contactEmail: 'new@example.com', deliveryEnabled: true };
    expect(store.write).not.toHaveBeenCalled();
    const update = await publishHome(draft, { heroSettings });
    expect(store.write).toHaveBeenCalledTimes(1);
    expect(store.write).toHaveBeenCalledWith('settings/general', update, { mergeFields: Object.keys(update) });
    expect(Object.keys(update).sort()).toEqual(['heroSettings', 'homePage', 'homeRevision', 'previousHome']);
    const published = JSON.parse(JSON.stringify(update)) as SiteSettings;
    const manual = resolveHeroTheme(published.heroSettings, {}, new Date('2028-12-24T12:00Z'));
    expect(manual.themeId).toBe(id);
    expect(manual.presentation).toEqual(choice);
    expect(heroSceneOf(manual.content)).toBe(scene);
    expect(published.heroSettings?.presentations?.[id]).toEqual(choice);
    expect(restoreHomeDraft(update.previousHome, published.heroSettings)).toEqual(homeDraft(draft));
    const auto = prepareCalendar(draft);
    const scheduled = resolveHeroTheme(auto, {}, new Date('2028-' + day + 'T12:00Z'));
    expect(scheduled.themeId).toBe(id);
    expect(scheduled.presentation).toEqual(defaultPresentation(id));
    expect(heroSceneOf(scheduled.content)).toBe(scene);
    expect(auto.presentations?.[id]).toEqual(defaultPresentation(id));
    expect(draft).toEqual(original);
  });

  it('switches from winter to Christmas to base without losing schedule or edits', () => {
    const calendar = prepareCalendar(draft);
    calendar.holidays.halloween.enabled = false;
    calendar.holidays.christmas.start = '12-20';
    const date = new Date('2026-12-17T12:00Z');
    expect(resolveHeroTheme(calendar, {}, date).themeId).toBe('winter');
    const holiday = selectHomeTheme({ ...draft, heroSettings: calendar }, 'christmas');
    expect(resolveHeroTheme(holiday, {}, date).themeId).toBe('christmas');
    const base = selectHomeTheme({ ...draft, heroSettings: holiday }, 'default');
    expect(resolveHeroTheme(base, {}, new Date('2026-12-24T12:00Z')).themeId).toBe('default');
    const restored = prepareCalendar({ ...draft, heroSettings: base });
    expect(restored.holidays).toEqual(calendar.holidays);
    expect(resolveHeroTheme(restored, {}, date).themeId).toBe('winter');
  });

  it('retains edited content and configuration when reopening or scheduling all six', () => {
    const hero = prepareCalendar(draft);
    hero.themes.summer = { ...hero.themes.summer, title: 'Vlastní titulek' };
    const choice = { optimized: false, style: 'base' as const, pins: ['a'] };
    const edited = { ...draft, heroSettings: configureTheme(hero, 'summer', choice) };
    const next = prepareCalendar(edited);
    expect(next.presentations?.summer).toEqual(choice);
    expect(themePreviews.summer(edited).heroSettings?.themes.summer?.title).toBe('Vlastní titulek');
    expect(next.themes.summer?.title).toBe('Vlastní titulek');
  });

  it('prepares just the selected design without changing active dates or mode', () => {
    const calendar = prepareCalendar(draft);
    expect(calendar.holidays.halloween.start).toBe('10-15');
    expect(calendar.holidays.christmas.end).toBe('01-06');
    const changed = prepareTheme(draft, 'halloween');
    expect(changed.holidays).toEqual(draft.heroSettings.holidays);
    expect(changed.holidaysEnabled).toBe(false);
    expect(changed.selectedTheme).toBe('default');
    expect(Object.keys(changed.presentations ?? {})).toEqual(['halloween']);
    expect(prepareTheme(draft, 'default')).toBe(draft.heroSettings);
  });

  it('respects custom Prague dates, gaps, manual fallback and a holiday spanning New Year', () => {
    const calendar = prepareCalendar(draft);
    const hero = { ...calendar, seasons: { ...SEASON_PERIODS, autumn: { ...SEASON_PERIODS.autumn, start: '09-03' } } };
    hero.holidays.christmas.end = '01-06';
    const at = (date: string) => resolveHeroTheme(hero, {}, new Date(date)).themeId;
    expect(at('2027-09-02T21:59Z')).toBe('default');
    expect(at('2027-09-02T22:00Z')).toBe('autumn');
    expect(at('2028-01-06T22:59Z')).toBe('christmas');
    expect(at('2028-01-06T23:00Z')).toBe('winter');
  });

  it('blocks stale submissions and overlapping seasons before writing', async () => {
    store.write.mockClear();
    const heroSettings = prepareCalendar(draft);
    store.current = { ...draft, homeRevision: 7 };
    await expect(publishHome(draft, { heroSettings })).rejects.toThrow('другой вкладке');
    store.current = { ...draft, homePage: { ...draft.homePage, pins: ['new'] } };
    await expect(publishHome(draft, { heroSettings })).rejects.toThrow('другой вкладке');
    store.current = draft;
    heroSettings.seasons = { ...SEASON_PERIODS, spring: { ...SEASON_PERIODS.spring, end: '06-01' } };
    await expect(publishHome(draft, { heroSettings })).rejects.toThrow('Весна и Лето');
    expect(store.write).not.toHaveBeenCalled();
  });

  it('rolls back one revision without accumulating history or reviving deleted photos', () => {
    const first = publicationUpdate(draft, draft, { heroSettings: prepareCalendar(draft) });
    const saved = { ...draft, ...first };
    const second = publicationUpdate(saved, saved, { heroSettings: draft.heroSettings });
    const current = { ...saved, ...second };
    const restored = publicationUpdate(current, current, restoreHomeDraft(second.previousHome, current.heroSettings));
    expect(restored.heroSettings).toEqual(first.heroSettings);
    expect(restored.previousHome).toEqual(homeDraft(current));
    expect(restored.homeRevision).toBe(3);
  });
});
