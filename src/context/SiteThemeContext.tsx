import { isHomePreview, listenForPreview, type PreviewDisplay } from '@/lib/homePreview';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  defaultSettings,
  getSiteSettings,
  listenSiteSettings,
  isFallbackSettings,
  type HeroSettings,
  type ThemePresentation,
  type HeroThemeId,
  type SiteSettings,
} from '@/firebase/services/settingsService';
import { pragueDayMonth, readThemePreview, resolveHeroTheme } from '@/lib/heroTheme';
import { normalizeHomePage, parseThemeCache, serializeThemeCache, type HomePageSettings, type PublishedThemeCache } from '@/lib/homePage';

/**
 * Сезонная/праздничная тема всего сайта.
 *
 * Подписка обновляет витрину после сохранения в админке; выбранная тема записывается в
 * <html data-theme-palette="autumn">, а цвета темы доступны любой секции
 * через CSS-переменные --theme-* (см. index.css).
 */

const CACHE_KEY = 'kvitko:hero-settings:v1';

function readCache(): PublishedThemeCache | null {
  try {
    return parseThemeCache(localStorage.getItem(CACHE_KEY));
  } catch {
    return null;
  }
}

function writeCache(serialized: string | null) {
  if (!serialized) return;
  try {
    localStorage.setItem(CACHE_KEY, serialized);
  } catch {
    // Приватный режим / заблокированное хранилище — просто без кэша.
  }
}

interface SiteThemeValue {
  /** Настройки сайта после загрузки; null — ещё грузятся. */
  settings: SiteSettings | null;
  /** Последняя опубликованная раскладка главной из кэша (до ответа Firestore). */
  cachedHomePage?: HomePageSettings;
  /** Тема решена (из кэша или из базы) — можно рисовать без мигания. */
  ready: boolean;
  themeId: HeroThemeId;
  previewDisplay?: PreviewDisplay;
  presentation?: ThemePresentation;
  mobile: boolean;
  hero: ReturnType<typeof resolveHeroTheme>;
  /** Перечитать настройки (например, после сохранения в админке). */
  refresh: () => Promise<void>;
}

const SiteThemeContext = createContext<SiteThemeValue | null>(null);

export function SiteThemeProvider({ children }: { children: ReactNode }) {
  const [inPreview] = useState(isHomePreview);
  const [display, setDisplay] = useState<PreviewDisplay>();
  const lastVersion = useRef<boolean>();
  const anchor = useRef<{ element: Element; offset: number }>();
  const [cache] = useState(() => inPreview ? null : readCache());
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [cachedHomePage, setCachedHomePage] = useState<HomePageSettings | undefined>(cache?.homePage);
  const [heroSettings, setHeroSettings] = useState<HeroSettings | undefined>(cache?.heroSettings);
  const [legacyImages, setLegacyImages] = useState<string[]>(cache?.heroSection ?? []);
  const [ready, setReady] = useState(cache !== null);
  const [preview] = useState(() => inPreview ? null : readThemePreview(window.location.search));

  const applySettings = useCallback((data: SiteSettings) => {
    try {
      setSettings(data);
      const fallback = isFallbackSettings(data);
      // Firestore недоступен — оставляем тему из кэша, а не откатываемся на базовую.
      if (fallback && readCache()) return;
      const heroSection = data.sectionImages?.heroSection ?? [];
      setHeroSettings(data.heroSettings);
      setLegacyImages(heroSection);
      if (!fallback) {
        setCachedHomePage(normalizeHomePage(data.homePage));
      }
      writeCache(serializeThemeCache(data, { isPreview: inPreview, isFallback: fallback }));
    } finally {
      setReady(true);
    }
  }, [inPreview]);

  const refresh = useCallback(async () => {
    applySettings(await getSiteSettings());
  }, [applySettings]);

  useEffect(() => {
    if (!inPreview) return listenSiteSettings(applySettings);
    return listenForPreview(data => {
      const { heroSettings: draft, sectionImages } = data;
      setSettings({ ...defaultSettings, ...data });
      setHeroSettings(draft);
      setLegacyImages(sectionImages?.heroSection ?? []);
      setReady(true);
    }, next => {
      if (lastVersion.current !== undefined && lastVersion.current !== next.optimized && window.scrollY > 0) {
        // Запоминаем видимый раздел до перестановки и изменения высоты блоков.
        const sections = document.querySelectorAll('[data-preview-block] > section, footer');
        const element = Array.from(sections).find(el => el.getBoundingClientRect().bottom > window.innerHeight * .35);
        if (element) anchor.current = { element, offset: element.getBoundingClientRect().top };
      }
      lastVersion.current = next.optimized;
      setDisplay(next);
    });
  }, [inPreview, applySettings]);

  // Расписание меняется и в открытой вкладке, даже если в базе нет новых записей.
  const [today, setToday] = useState(() => new Date());
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const resize = () => setMobile(media.matches);
    const tick = () => {
      const now = new Date();
      setToday(old => pragueDayMonth(old) === pragueDayMonth(now) ? old : now);
    };
    const timer = window.setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    media.addEventListener('change', resize);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      media.removeEventListener('change', resize);
    };
  }, []);

  const hero = useMemo(
    () => resolveHeroTheme(heroSettings, { heroSection: legacyImages }, today, preview),
    [heroSettings, legacyImages, today, preview],
  );

  // До отрисовки, чтобы секции не мелькали цветами базовой темы.
  useLayoutEffect(() => {
    document.documentElement.dataset.themePalette = hero.themeId;
  }, [hero.themeId]);

  const { presentation } = hero;

  useLayoutEffect(() => {
    if (!inPreview) return;
    const saved = anchor.current;
    anchor.current = undefined;
    if (saved?.element.isConnected) {
      const rect = saved.element.getBoundingClientRect();
      const offset = Math.max(saved.offset, Math.min(80, window.innerHeight * .35 - rect.height));
      window.scrollBy({ top: rect.top - offset, behavior: 'instant' });
    }
  }, [inPreview, display?.optimized]);

  const value = useMemo<SiteThemeValue>(
    () => ({ settings, cachedHomePage, ready, themeId: hero.themeId, hero, refresh, presentation, mobile, previewDisplay: display }),
    [settings, cachedHomePage, ready, hero, refresh, presentation, mobile, display],
  );

  if (inPreview && !ready) return null;
  return <SiteThemeContext.Provider value={value}>{children}</SiteThemeContext.Provider>;
}

export function useSiteTheme(): SiteThemeValue {
  const value = useContext(SiteThemeContext);
  if (!value) throw new Error('useSiteTheme должен использоваться внутри SiteThemeProvider');
  return value;
}
