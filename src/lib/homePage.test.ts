import { describe, expect, it, vi } from 'vitest';
import type { Category } from '@/firebase/services/categoryService';
import type { Flower } from '@/firebase/services/flowerService';
import type { Product } from '@/firebase/services/productService';
import type { SiteSettings } from '@/firebase/services/settingsService';
import { changedSettings, homeDraft, restoreHomeDraft } from './homeDraft';
import {
  autumnPreview, christmasPreview, halloweenPreview, initialPreviewStyle, listenForPreview,
  springPreview, summerPreview, winterPreview,
} from './homePreview';
import { PUBLISHABLE_SCENE_IDS } from './heroScenes';
import { heroSceneOf, resolveHeroTheme } from './heroTheme';
import {
  HOME_BLOCKS, compactHomePage, deliveryLabel, homeArticles, homeSelection,
  moveItem, normalizeHomePage, parseThemeCache, serializeThemeCache, sharedThreshold, atelierFlowers, visibleBlocks,
} from './homePage';

const product = (id: string, patch: Partial<Product> = {}): Product => ({
  id, name: id, description: '', category: 'cat', price: 250, featured: true, inStock: true,
  imageUrl: '', createdAt: new Date(0), ...patch,
});
const categories = [{ id: 'cat', name: 'Kytice', slug: 'kytice', isActive: true }] as Category[];

describe('home layout', () => {
  it('previews Halloween without overwriting the scheduled theme, copy or pickup settings', () => {
    const draft = {
      ...homeDraft({}), address: 'Praha', sectionImages: {}, contactPhone: '123', deliveryEnabled: false,
      openingHours: { weekdays: '09–18', saturday: '10–14', sunday: 'Zavřeno' },
    };
    draft.heroSettings.themes.halloween = { artMode: 'image', title: 'Kouzlo', secondaryLabel: 'Vlastní kytice' };
    const original = structuredClone(draft);
    const preview = halloweenPreview(draft);
    const hero = resolveHeroTheme(preview.heroSettings, {}, new Date('2026-12-24T12:00:00Z'));
    expect(hero.themeId).toBe('halloween');
    expect(heroSceneOf(hero.content)).toBe('witch-hat');
    expect(hero.content).toMatchObject({ title: 'Kouzlo', secondaryLabel: 'Vlastní kytice' });
    expect(preview).toMatchObject({ deliveryEnabled: false, contactPhone: '123' });
    expect(draft).toEqual(original);
  });

  it('defaults to light seasonal accents and reserves festive styling for the two holidays', () => {
    expect(initialPreviewStyle('default')).toBe('base');
    for (const id of ['winter', 'spring', 'summer', 'autumn'] as const) expect(initialPreviewStyle(id)).toBe('seasonal');
    for (const id of ['christmas', 'halloween'] as const) expect(initialPreviewStyle(id)).toBe('festive');
  });

  it('accepts display changes only from the parent and keeps them separate from the draft', () => {
    const parent = { postMessage: vi.fn() };
    const origin = 'https://shop.example';
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    vi.stubGlobal('window', { parent, addEventListener, removeEventListener });
    vi.stubGlobal('location', { origin });
    try {
      const apply = vi.fn();
      const display = vi.fn();
      const stop = listenForPreview(apply, display);
      const receive = addEventListener.mock.calls[0][1];
      const data = { type: 'home-display', display: { style: 'festive', menu: 'mobile' } };
      receive({ origin, source: {}, data });
      receive({ origin: 'https://other.example', source: parent, data });
      expect(display).not.toHaveBeenCalled();
      receive({ origin, source: parent, data });
      expect(display).toHaveBeenCalledWith(data.display);
      expect(apply).not.toHaveBeenCalled();
      stop();
      expect(removeEventListener).toHaveBeenCalledWith('message', receive);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    { theme: 'winter', scene: 'winter-box', makePreview: winterPreview, title: 'Zimní něha.', month: '01' },
    { theme: 'spring', scene: 'spring-basket', makePreview: springPreview, title: 'Kousek jara', month: '04' },
    { theme: 'summer', scene: 'summer-pitcher', makePreview: summerPreview, title: 'Léto jako', month: '07' },
    { theme: 'autumn', scene: 'autumn-vase', makePreview: autumnPreview, title: 'Podzim', month: '09' },
  ] as const)('shows $scene in both preview and storefront and keeps the saved season and Christmas', ({ theme, scene, makePreview, title, month }) => {
    const draft = {
      ...homeDraft({}), address: 'Praha', deliveryEnabled: false, sectionImages: {},
      openingHours: { weekdays: '09–18', saturday: '10–14', sunday: 'Zavřeno' },
    };
    draft.heroSettings.mode = 'auto';
    draft.heroSettings.holidaysEnabled = true;
    draft.heroSettings.themes.christmas = { artMode: 'scene', scene: 'christmas-box' };
    const original = structuredClone(draft);
    const xmas = new Date('2026-12-24T12:00:00Z');
    const inSeason = new Date(`2027-${month}-21T12:00:00Z`);
    const preview = makePreview(draft);
    expect(PUBLISHABLE_SCENE_IDS).toContain(scene);
    expect(heroSceneOf(resolveHeroTheme(preview.heroSettings, {}, inSeason).content)).toBe(scene);
    vi.stubGlobal('window', { parent: {}, location: { pathname: '/', search: '?home-preview' } });
    try {
      const hero = resolveHeroTheme(preview.heroSettings, {}, xmas);
      expect(hero.themeId).toBe(theme);
      expect(hero.content.title).toBe(title);
      expect(heroSceneOf(hero.content)).toBe(scene);
      expect(preview.deliveryEnabled).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(draft).toEqual(original);
    expect(resolveHeroTheme(draft.heroSettings, {}, xmas).themeId).toBe('christmas');
  });

  it('leaves the existing autumn cascade and Halloween schedule intact after previewing the vase', () => {
    const draft = {
      ...homeDraft({}), address: 'Praha', sectionImages: {},
      openingHours: { weekdays: '09–18', saturday: '10–14', sunday: 'Zavřeno' },
    };
    draft.heroSettings.mode = 'auto';
    draft.heroSettings.holidaysEnabled = true;
    draft.heroSettings.themes.autumn = { artMode: 'scene', scene: 'autumn-cascade' };
    const preview = autumnPreview(draft);
    const halloween = new Date('2026-10-31T12:00:00Z');
    expect(preview.heroSettings?.themes.autumn?.scene).toBe('autumn-vase');
    expect(PUBLISHABLE_SCENE_IDS).toContain('autumn-cascade');
    expect(heroSceneOf(resolveHeroTheme(draft.heroSettings, {}, new Date('2026-10-05T12:00:00Z')).content)).toBe('autumn-cascade');
    expect(heroSceneOf(resolveHeroTheme(draft.heroSettings, {}, halloween).content)).toBe('witch-hat');
  });

  it('keeps the Christmas scene and mockup copy inside the preview, even during another holiday', () => {
    const draft = {
      ...homeDraft({}), address: 'Praha', deliveryEnabled: false, sectionImages: {},
      openingHours: { weekdays: '09–18', saturday: '10–14', sunday: 'Zavřeno' },
    };
    draft.heroSettings.holidaysEnabled = true;
    draft.heroSettings.themes.christmas = { title: 'Saved', artMode: 'image' };
    const original = structuredClone(draft);
    const preview = christmasPreview(draft);
    const halloween = new Date('2026-10-31T12:00:00Z');
    const hero = resolveHeroTheme(preview.heroSettings, {}, halloween);
    expect(hero.themeId).toBe('christmas');
    expect(hero.content.title).toBe('Saved');
    expect(hero.content.highlight).toBe('kousek kouzla.');
    expect(heroSceneOf(hero.content)).toBe('christmas-box');
    expect(preview.deliveryEnabled).toBe(false);
    expect(draft).toEqual(original);
    expect(resolveHeroTheme(draft.heroSettings, {}, halloween).themeId).toBe('halloween');
    expect(resolveHeroTheme(draft.heroSettings, {}, new Date('2026-12-24T12:00:00Z')).themeId).toBe('default');
  });

  it('keeps the original order when upgrading, repairs partial and duplicate keys', () => {
    expect(normalizeHomePage().order).toEqual(HOME_BLOCKS);
    const page = normalizeHomePage({ order: ['blog', 'blog', 'hero'], hidden: [...HOME_BLOCKS], productCount: 0 });
    expect(page.order.slice(0, 2)).toEqual(['blog', 'hero']);
    expect(page.order).toHaveLength(HOME_BLOCKS.length);
    expect(page.hidden).not.toContain('hero');
    expect(page.productCount).toBe(1);
    expect(normalizeHomePage(page)).toEqual(page);
  });

  it('reorders without mutating content and keeps pins in the compact layout', () => {
    const page = normalizeHomePage({ pins: ['a'], articleId: 'news' });
    const moved = moveItem(page.order, 3, 0);
    expect(moved[0]).toBe('products');
    expect(page.order[0]).toBe('hero');
    expect(moveItem(moved, 0, 3)).toEqual(page.order);
    expect(moveItem(moved, 0, -1)).toEqual(moved);
    expect(compactHomePage(page)).toMatchObject({ pins: ['a'], articleId: 'news', hidden: ['blog', 'closing'] });
  });

  it('publishes only modified fields, leaving unrelated settings alone', () => {
    const saved = { siteName: 'Demo', sectionImages: { deliverySection: ['a'] } } as SiteSettings;
    const homePage = normalizeHomePage();
    expect(changedSettings({ ...saved, homePage }, saved)).toEqual({ homePage });
    expect(changedSettings({ ...saved }, saved)).toEqual({});
  });

  it('clears the dirty flag after restoring visibility, without ignoring layout changes', () => {
    const page = normalizeHomePage({ hidden: ['delivery', 'blog'], pins: ['a', 'b'] });
    const { hidden, ...other } = page;
    const saved = { homePage: { hidden, ...other } } as SiteSettings;
    const restored = { ...page, hidden: [...page.hidden].reverse() };
    expect(changedSettings({ ...saved, homePage: restored }, saved)).toEqual({});
    expect(changedSettings({ ...saved, homePage: { ...page, hidden: [] } }, saved)).toHaveProperty('homePage');
    expect(changedSettings({ ...saved, homePage: { ...page, pins: ['b', 'a'] } }, saved)).toHaveProperty('homePage');
    expect(page.hidden).toEqual(['delivery', 'blog']);
  });

  it('restores text without replacing recently changed or removed theme images', () => {
    const old = homeDraft({});
    old.heroSettings.themes.autumn = { title: 'Test', desktopImage: 'deleted', mobileImage: 'old' };
    const current = homeDraft({}).heroSettings;
    current.themes.autumn = { mobileImage: 'new' };
    current.themes.winter = { desktopImage: 'winter' };
    const restored = restoreHomeDraft(old, current);
    expect(restored.heroSettings.themes.autumn).toEqual({ title: 'Test', mobileImage: 'new' });
    expect(restored.heroSettings.themes.winter).toEqual(current.themes.winter);
    expect(old.heroSettings.themes.autumn.desktopImage).toBe('deleted');
  });
});

describe('storefront data', () => {
  it('hides empty sections and respects saved order once data is available', () => {
    const page = normalizeHomePage({
      order: ['blog', 'products'], hidden: ['hero', 'benefits', 'closing', 'delivery'],
    });
    const counts = { products: 0, occasions: 0, categories: 0, delivery: 1, atelier: 0, reviews: 0, blog: 0 };
    expect(visibleBlocks(page, counts)).toEqual([]);
    expect(visibleBlocks(page, { ...counts, products: 2, blog: 1 })).toEqual(['blog', 'products']);
  });

  it('keeps only available, illustrated flowers for the interactive preview', () => {
    const flower = { id: 'a', name: { cs: 'Růže' }, imageUrl: 'rose.webp', price: 90, stockQuantity: 0 } as Flower;
    expect(atelierFlowers([flower, { ...flower, price: 0 }, { ...flower, imageUrl: '' },
      { ...flower, inStock: false }, { ...flower, forCustomBouquet: false }]))
      .toMatchObject([{ id: 'a', name: 'Růže', stockQuantity: 0 }]);
  });

  it('pins even non-featured products and replaces unavailable slots in stable order', () => {
    const page = normalizeHomePage({ pins: ['x', 'x', 'c', 'd', 'e', 'f'], productCount: 3 });
    const products = [product('a'), product('b'), product('c', { featured: false }),
      product('d', { stockQuantity: 0 }), product('e', { inStock: false })];
    expect(page.pins).toEqual(['x', 'c', 'd', 'e']);
    expect(homeSelection(products, categories, page).featured.map(p => p.id)).toEqual(['c', 'a', 'b']);
    expect(homeSelection([], categories, page).featured).toEqual([]);
  });

  it('distinguishes category and occasion and excludes empty destinations', () => {
    const result = homeSelection([product('a'), product('b', { inStock: false, occasions: ['wedding'] })],
      categories, normalizeHomePage());
    expect(result.occasions).toEqual([]);
    expect(result.destinations.get('category:cat')).toBe('/catalog/kytice');
    expect(result.destinations.has('occasion:wedding')).toBe(false);
  });

  it('counts tags separately from their visibility on the home page', () => {
    const result = homeSelection([product('a', { occasions: ['wedding', 'birthday'] })], [],
      normalizeHomePage({ disabledOccasions: ['birthday'] }));
    expect(result.occasions.map(o => o.key)).toEqual(['wedding']);
    expect(result.counts.birthday).toBe(1);
    expect(result.destinations.get('occasion:wedding')).toBe('/catalog?prilezitost=wedding');
  });

  it('uses only published options and falls back when a selected post disappears', () => {
    const posts = ['a', 'b', 'c', 'd'].map(id => ({ id }));
    const settings = normalizeHomePage({ articleId: 'd' });
    expect(homeArticles(posts, settings).map(p => p.id)).toEqual(['d', 'a', 'b']);
    expect(homeArticles(posts.slice(0, 2), settings)).toEqual([]);
    expect(homeArticles(posts.slice(0, 1), { ...settings, compact: ['blog'] })).toEqual([posts[0]]);
  });

  it('only advertises a common threshold and time for matching delivery zones', () => {
    expect(sharedThreshold([])).toBeNull();
    expect(sharedThreshold([{ freeOver: 1500 }, { freeOver: 2000 }])).toBeNull();
    expect(sharedThreshold([{ freeOver: 1500 }, {}])).toBeNull();
    expect(sharedThreshold([{ freeOver: 1500 }])).toBe(1500);
    expect(deliveryLabel([{ time: '2 h' }, { time: '3 h' }])).toBe('Doručení podle zóny');
    expect(normalizeHomePage({ cutoff: '29:00' }).cutoff).toBe('');
    expect(normalizeHomePage({ cutoff: '14:00' }).cutoff).toBe('14:00');
  });

  it('serialises and validates published theme/homePage cache safely without caching drafts', () => {
    expect(parseThemeCache(null)).toBeNull();
    expect(parseThemeCache('{broken')).toBeNull();
    expect(parseThemeCache('[]')).toBeNull();
    expect(parseThemeCache(JSON.stringify({ heroSection: 'not-array' }))).toBeNull();

    // Old shape without homePage keeps hero cache and omits homePage.
    const oldShape = parseThemeCache(JSON.stringify({ heroSection: ['hero.webp'], heroSettings: { mode: 'manual' } }));
    expect(oldShape).toEqual({ heroSection: ['hero.webp'], heroSettings: { mode: 'manual' } });
    expect(oldShape?.homePage).toBeUndefined();

    // Invalid homePage shape is ignored rather than crashing.
    const badHome = parseThemeCache(JSON.stringify({ heroSection: [], homePage: { order: ['unknown'] } }));
    expect(badHome).toEqual({ heroSection: [] });
    expect(badHome?.homePage).toBeUndefined();

    // Valid published settings round-trip cleanly.
    const published = {
      sectionImages: { heroSection: ['a.webp'] },
      homePage: normalizeHomePage({ hidden: ['blog'], productCount: 4 }),
    };
    const raw = serializeThemeCache(published);
    expect(raw).not.toBeNull();
    expect(parseThemeCache(raw)).toEqual({
      heroSection: ['a.webp'],
      homePage: normalizeHomePage({ hidden: ['blog'], productCount: 4 }),
    });

    // Preview drafts and fallback settings must never be cached.
    expect(serializeThemeCache(published, { isPreview: true })).toBeNull();
    expect(serializeThemeCache(published, { isFallback: true })).toBeNull();
  });
});
