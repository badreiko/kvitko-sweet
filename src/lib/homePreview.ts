import type { HeroThemeContent, HeroThemeId, SiteSettings, SeasonalTheme, ThemePresentation, HeroSettings } from '@/firebase/services/settingsService';
import { homeDraft, type HomeDraft } from './homeDraft';
import { HERO_HOLIDAY_DEFAULTS, HERO_THEME_DEFAULTS, SEASON_PERIODS, isHeroThemeReady } from './heroTheme';

type FooterDetails = Pick<SiteSettings, 'siteName' | 'contactPhone' | 'contactEmail' | 'companyIco' |
  'companyDic' | 'companyRegistry' | 'facebookUrl' | 'instagramUrl'>;
export type HomePreview = Pick<SiteSettings, 'homePage' | 'heroSettings' | 'sectionImages' | 'deliveryEnabled' |
  'woltUrl' | 'address' | 'openingHours'> & Partial<FooterDetails>;

export function homePreviewData(settings: SiteSettings): HomePreview & HomeDraft {
  const { sectionImages, deliveryEnabled, woltUrl, address, openingHours } = settings;
  const { siteName, contactPhone, contactEmail, companyIco, companyDic, companyRegistry, facebookUrl, instagramUrl } = settings;
  return {
    ...homeDraft(settings), sectionImages, deliveryEnabled, woltUrl, address, openingHours,
    siteName, contactPhone, contactEmail, companyIco, companyDic, companyRegistry, facebookUrl, instagramUrl,
  };
}

// Управление меню и сравнением не сохраняется в настройках сайта.
export interface PreviewDisplay {
  optimized?: boolean;
  mobile?: boolean;
  style: 'base' | 'seasonal' | 'festive';
  menu: 'closed' | 'desktop' | 'mobile';
}

export function initialPreviewStyle(theme?: HeroThemeId): PreviewDisplay['style'] {
  if (!theme || theme === 'default') return 'base';
  return theme === 'christmas' || theme === 'halloween' ? 'festive' : 'seasonal';
}

const hasText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

function fillMissingContent(
  saved: Partial<HeroThemeContent> | undefined,
  preset: Partial<HeroThemeContent>,
): Partial<HeroThemeContent> {
  const next: Partial<HeroThemeContent> = { ...saved };
  for (const [key, value] of Object.entries(preset) as [keyof HeroThemeContent, unknown][]) {
    if (typeof value === 'string') {
      if (!hasText(saved?.[key])) {
        (next as Record<string, unknown>)[key] = value;
      }
    } else if (saved?.[key] === undefined) {
      (next as Record<string, unknown>)[key] = value;
    }
  }
  return next;
}

/** Готовая композиция с сохранёнными правками этой темы. */
function seasonalPreview(draft: HomePreview & HomeDraft, theme: Exclude<HeroThemeId, 'default'>, content: Partial<HeroThemeContent>): HomePreview {
  const hero = draft.heroSettings;
  if (hero.presentations?.[theme] && isHeroThemeReady(hero, theme)) {
    return { ...draft, heroSettings: { ...hero, mode: 'manual', selectedTheme: theme, holidaysEnabled: false } };
  }
  const saved = hero.themes[theme];
  const artMode = saved?.artMode ?? HERO_THEME_DEFAULTS[theme].artMode;
  const hasReadyImage = artMode === 'image' && Boolean(saved?.desktopImage?.trim() || saved?.mobileImage?.trim());
  const { scene, ...textPreset } = content;
  const merged = fillMissingContent(saved, {
    ...(theme !== 'halloween' && {
      secondaryLabel: '',
      signatureKicker: '',
      signatureTitle: 'Květiny vázané s láskou v Praze',
    }),
    ...textPreset,
  });
  if (!hasReadyImage) {
    merged.artMode = 'scene';
    if (scene) merged.scene = scene;
  }
  return {
    ...draft,
    heroSettings: {
      ...hero,
      mode: 'manual',
      selectedTheme: theme,
      holidaysEnabled: false,
      themes: {
        ...hero.themes,
        [theme]: merged,
      },
    },
  };
}

export function halloweenPreview(draft: HomePreview & HomeDraft) {
  return seasonalPreview(draft, 'halloween', { scene: 'witch-hat' });
}

export function christmasPreview(draft: HomePreview & HomeDraft) {
  return seasonalPreview(draft, 'christmas', {
    scene: 'christmas-box',
    eyebrow: 'Vánoce & Silvestr · Zimní kolekce',
    title: 'Darujte',
    highlight: 'kousek kouzla.',
    description: 'Zimní květiny. Vánoční radost. Novoroční přání.',
    primaryLabel: 'Vybrat sváteční kytici',
  });
}

export function winterPreview(draft: HomePreview & HomeDraft) {
  return seasonalPreview(draft, 'winter', {
    scene: 'winter-box',
    eyebrow: 'Zimní kolekce · Kvitko Sweet',
    title: 'Zimní něha.',
    highlight: 'V každém květu.',
    description: 'Krása zimy ukrytá v každé kytici.',
    primaryLabel: 'Vybrat zimní kytici',
    closingLine: 'Kouzlo zimy / v každé / kytici',
  });
}

export function springPreview(draft: HomePreview & HomeDraft) {
  return seasonalPreview(draft, 'spring', {
    scene: 'spring-basket',
    eyebrow: 'Jarní kolekce · Kvitko Sweet',
    title: 'Kousek jara',
    highlight: 'pro radost.',
    description: 'Svěží tulipány, něžné narcisy a vůně šeříku.',
    primaryLabel: 'Vybrat jarní kytici',
    closingLine: 'Nechte jaro / rozkvést / u vás doma',
  });
}

export function summerPreview(draft: HomePreview & HomeDraft) {
  return seasonalPreview(draft, 'summer', {
    scene: 'summer-pitcher',
    eyebrow: 'Letní kolekce · Kvitko Sweet',
    title: 'Léto jako',
    highlight: 'malované.',
    description: 'Zlaté slunečnice, bílé kopretiny a modré chrpy.',
    primaryLabel: 'Vybrat letní kytici',
    closingLine: 'Kousek léta / v každé / kytici',
  });
}

export function autumnPreview(draft: HomePreview & HomeDraft) {
  return seasonalPreview(draft, 'autumn', {
    scene: 'autumn-vase',
    eyebrow: 'Podzimní kolekce · Kvitko Sweet',
    title: 'Podzim',
    highlight: 'v plném květu.',
    description: 'Vínové jiřiny, krémové chryzantémy a šípky.',
    primaryLabel: 'Vybrat podzimní kytici',
    closingLine: 'Barvy podzimu / v každé / kytici',
  });
}

export const themePreviews = {
  spring: springPreview, summer: summerPreview, autumn: autumnPreview,
  winter: winterPreview, halloween: halloweenPreview, christmas: christmasPreview,
};

export function defaultPresentation(id: SeasonalTheme): ThemePresentation {
  return { style: initialPreviewStyle(id), optimized: true, pins: [] };
}

// Пишем только настройки выбранной темы. Фото из локального предпросмотра в них не входит.
export function configureTheme(hero: HeroSettings, id: SeasonalTheme, choice: ThemePresentation): HeroSettings {
  const existing = hero.presentations?.[id];
  const saved = hero.themes[id];
  const content = !existing && choice.optimized && id === 'halloween'
    ? fillMissingContent(saved, {
      eyebrow: 'Halloween · 31. října',
      description: 'Sametové růže, lilie a dýně v barvách podzimu.',
      secondaryLabel: '', signatureTitle: '', signatureKicker: '',
    })
    : { ...saved };
  return {
    ...hero,
    themes: { ...hero.themes, [id]: content },
    presentations: { ...hero.presentations, [id]: choice },
  };
}

// Оформление темы меняется независимо от режима показа и дат.
export function prepareTheme(draft: HomePreview & HomeDraft, id: HeroThemeId): HeroSettings {
  const hero = draft.heroSettings;
  if (id === 'default' || (hero.presentations?.[id] && isHeroThemeReady(hero, id))) return hero;
  const preset = themePreviews[id](draft).heroSettings;
  return preset ? configureTheme({ ...hero, themes: preset.themes }, id, hero.presentations?.[id] ?? defaultPresentation(id)) : hero;
}

// Один выбор для редактора, предпросмотра и публикации. Даты сохраняются для возврата к календарю.
export function selectHomeTheme(home: HomePreview & HomeDraft, id: HeroThemeId): HeroSettings {
  const hero = prepareTheme(home, id);
  return { ...hero, mode: 'manual', selectedTheme: id, holidaysEnabled: false };
}

export function prepareCalendar(draft: HomePreview & HomeDraft): HeroSettings {
  let hero = draft.heroSettings;
  for (const id of Object.keys(themePreviews) as SeasonalTheme[]) {
    hero = prepareTheme({ ...draft, heroSettings: hero }, id);
  }
  if (hero.seasons) {
    return { ...hero, mode: 'auto', holidaysEnabled: hero.holidays.christmas.enabled || hero.holidays.halloween.enabled };
  }
  const seasons = SEASON_PERIODS;
  const holidays = hero.holidays;
  // При первом подключении календаря обновляем только неиспользованные стандартные периоды.
  const needsSuggestedDates = (id: keyof typeof holidays) => !draft.heroSettings.seasons &&
    !draft.heroSettings.holidaysEnabled && holidays[id].start === HERO_HOLIDAY_DEFAULTS[id].start &&
    holidays[id].end === HERO_HOLIDAY_DEFAULTS[id].end;
  return {
    ...hero, mode: 'auto', holidaysEnabled: true,
    seasons: {
      spring: { ...seasons.spring, enabled: true }, summer: { ...seasons.summer, enabled: true },
      autumn: { ...seasons.autumn, enabled: true }, winter: { ...seasons.winter, enabled: true },
    },
    holidays: {
      halloween: { ...holidays.halloween, enabled: true, ...(needsSuggestedDates('halloween') && { start: '10-15' }) },
      christmas: { ...holidays.christmas, enabled: true, ...(needsSuggestedDates('christmas') && { end: '01-06' }) },
    },
  };
}

export function isHomePreview() {
  return typeof window !== 'undefined' && window.parent !== window &&
    window.location.pathname === '/' && new URLSearchParams(window.location.search).has('home-preview');
}

export function listenForPreview(apply: (draft: HomePreview) => void, display: (value: PreviewDisplay) => void) {
  function receive(event: MessageEvent) {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if (event.data?.type === 'home-draft') {
      if (event.data.display) display(event.data.display);
      apply(event.data.draft);
    }
    if (event.data?.type === 'home-display') display(event.data.display);
  }
  window.addEventListener('message', receive);
  window.parent.postMessage({ type: 'home-ready' }, location.origin);
  return () => window.removeEventListener('message', receive);
}
