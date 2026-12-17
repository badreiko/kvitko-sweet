import type { HeroSettings, SiteSettings } from '@/firebase/services/settingsService';
import { conflictingPeriods, HERO_THEME_IDS, normalizeHeroSettings } from './heroTheme';
import { normalizeHomePage, type HomePageSettings } from './homePage';

export interface HomeDraft {
  homePage: HomePageSettings;
  heroSettings: HeroSettings;
}

export function homeDraft(settings: Pick<SiteSettings, 'homePage' | 'heroSettings'>): HomeDraft {
  return { homePage: normalizeHomePage(settings.homePage), heroSettings: normalizeHeroSettings(settings.heroSettings) };
}

// Изображения публикуются отдельно. Старый черновик не должен вернуть удалённое фото.
export function restoreHomeDraft(draft: HomeDraft, current?: HeroSettings): HomeDraft {
  const page = homeDraft(draft);
  const themes: HeroSettings['themes'] = {};
  for (const id of HERO_THEME_IDS) {
    const theme = { ...page.heroSettings.themes[id] };
    delete theme.desktopImage;
    delete theme.mobileImage;
    const saved = current?.themes?.[id];
    if (saved?.desktopImage) theme.desktopImage = saved.desktopImage;
    if (saved?.mobileImage) theme.mobileImage = saved.mobileImage;
    if (Object.keys(theme).length) themes[id] = theme;
  }
  return { ...page, heroSettings: { ...page.heroSettings, themes } };
}

// Firestore can return maps in a different key order. Only membership matters
// for switches, while block order and pinned product order are significant.
function comparablePage(value: HomePageSettings) {
  const page = normalizeHomePage(value);
  page.hidden.sort();
  page.compact.sort();
  page.disabledOccasions.sort();
  return JSON.stringify(page);
}

export function changedSettings(next: SiteSettings, saved: SiteSettings): Partial<SiteSettings> {
  const keys = Object.keys(next) as (keyof SiteSettings)[];
  return Object.fromEntries(keys.filter(key => {
    if (next[key] === saved[key]) return false;
    if (key === 'homePage' && next.homePage && saved.homePage) {
      return comparablePage(next.homePage) !== comparablePage(saved.homePage);
    }
    return JSON.stringify(next[key]) !== JSON.stringify(saved[key]);
  })
    .map(key => [key, next[key]]));
}

// Сравниваем карты независимо от порядка ключей. Порядок товаров и блоков важен.
function fingerprint(settings: SiteSettings) {
  return JSON.stringify(homeDraft(settings), (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
      : value);
}

export function publicationUpdate(current: SiteSettings, saved: SiteSettings, changes: Partial<SiteSettings>) {
  if (current.homeRevision !== saved.homeRevision || fingerprint(current) !== fingerprint(saved)) {
    throw new Error('Главная изменилась в другой вкладке. Обновите страницу и заново выберите тему.');
  }
  const next = homeDraft({ ...current, ...changes });
  const conflict = conflictingPeriods(next.heroSettings);
  if (conflict) throw new Error('Пересекаются периоды тем ' + conflict);
  return {
    ...changes,
    ...next,
    previousHome: homeDraft(current),
    homeRevision: (current.homeRevision ?? 0) + 1,
  };
}
