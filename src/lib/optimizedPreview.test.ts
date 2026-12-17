import { describe, expect, it } from 'vitest';
import type { Category } from '@/firebase/services/categoryService';
import type { Product } from '@/firebase/services/productService';
import type { HeroThemeId } from '@/firebase/services/settingsService';
import { homeDraft } from './homeDraft';
import {
  autumnPreview, christmasPreview, halloweenPreview, springPreview, summerPreview, winterPreview,
} from './homePreview';
import { normalizeHomePage } from './homePage';
import { configureTheme, defaultPresentation } from './homePreview';
import { deriveHomeEditorState, optimizedHomePage, previewProducts } from './optimizedPreview';

const categories = [{ id: 'b', slug: 'bouquets' }] as Category[];
const product = (name: string, patch: Partial<Product> = {}): Product => ({
  id: name, name, category: 'b', price: 250, description: '', featured: true, inStock: true,
  imageUrl: '', createdAt: new Date(0), ...patch,
});
const draft = {
  ...homeDraft({}), address: 'Praha 4', deliveryEnabled: false, sectionImages: { deliverySection: ['saved.webp'] },
  openingHours: { weekdays: '09–18', saturday: '10–14', sunday: 'Zavřeno' },
};

describe('optimized theme comparison', () => {
  it.each([
    [springPreview, 'Jarní romance'], [summerPreview, 'Slunečnice'], [autumnPreview, 'Podzimní kytice'],
    [winterPreview, 'Bílá elegance'], [christmasPreview, 'Vánoční věnec'], [halloweenPreview, 'Halloween'],
  ] as const)('keeps the original and the pickup details when prioritising %s, %s', (create, expected) => {
    const original = create(draft);
    const before = structuredClone(original);
    const theme = original.heroSettings?.selectedTheme ?? 'default';
    const products = [product('Růže'), product(expected, { seasons: theme === 'default' ? [] : [theme] }),
      product('Jiná sezóna', { seasons: [theme === 'summer' ? 'winter' : 'summer'] })];
    const picks = previewProducts(products, categories, theme, []);
    const page = optimizedHomePage(normalizeHomePage(original.homePage), original.deliveryEnabled);
    const result = { ...original, homePage: page };
    expect(picks[0]?.id).toBe(expected);
    expect(picks.map(p => p.id)).toEqual([expected, 'Růže']);
    expect(result.homePage?.order.slice(0, 6)).toEqual(['hero', 'benefits', 'products', 'categories', 'delivery', 'atelier']);
    expect(result.homePage?.compact).toEqual(expect.arrayContaining(['benefits', 'products', 'atelier', 'delivery']));
    expect(result.homePage?.hidden).toEqual(expect.arrayContaining(['blog', 'occasions']));
    expect(result.address).toBe(draft.address);
    expect(result.openingHours).toEqual(draft.openingHours);
    expect(result.deliveryEnabled).toBe(false);
    expect(result.heroSettings?.themes[theme]?.scene).toEqual(original.heroSettings?.themes[theme]?.scene);
    expect(original).toEqual(before);
  });

  it('keeps hidden sections, temporary store photo and Halloween copy isolated', () => {
    const original = halloweenPreview(draft);
    if (original.homePage) original.homePage.hidden = ['reviews'];
    const optimized = optimizedHomePage(normalizeHomePage(original.homePage), false, 'blob:local');
    expect(optimized.hidden).toContain('reviews');
    expect(optimized.compact).not.toContain('delivery');
    expect(original.sectionImages.deliverySection).toEqual(['saved.webp']);
    const hero = configureTheme(original.heroSettings ?? draft.heroSettings, 'halloween', defaultPresentation('halloween'));
    expect(hero.themes.halloween?.secondaryLabel).toBe('');
    expect(original.heroSettings?.themes.halloween?.secondaryLabel).toBeUndefined();
    expect(JSON.stringify(hero)).not.toContain('blob:');
  });

  it('derives effective home editor state from optimizedHomePage without mutating stored settings', () => {
    const stored = normalizeHomePage({
      hidden: ['reviews'],
      compact: [],
      productCount: 8,
      pins: ['p1'],
    });
    const before = structuredClone(stored);

    const plain = deriveHomeEditorState(stored, { optimized: false, deliveryEnabled: false });
    expect(plain.optimized).toBe(false);
    expect(plain.orderLocked).toBe(false);
    expect(plain.productsLocked).toBe(false);
    expect(plain.effectivePage).toBe(stored);
    expect(plain.blocks.occasions).toEqual({ enabled: true, hiddenByTheme: false, compact: false, compactLockedByTheme: false });
    expect(plain.blocks.reviews).toEqual({ enabled: false, hiddenByTheme: false, compact: false, compactLockedByTheme: false });

    const optNoPhoto = deriveHomeEditorState(stored, { optimized: true, deliveryEnabled: false });
    expect(optNoPhoto.optimized).toBe(true);
    expect(optNoPhoto.orderLocked).toBe(true);
    expect(optNoPhoto.productsLocked).toBe(true);
    expect(optNoPhoto.effectivePage.productCount).toBe(8);
    expect(deriveHomeEditorState(stored, { optimized: true, productCount: 12 }).effectivePage.productCount).toBe(12);
    expect(optNoPhoto.blocks.occasions).toMatchObject({ enabled: false, hiddenByTheme: true });
    expect(optNoPhoto.blocks.blog).toMatchObject({ enabled: false, hiddenByTheme: true });
    expect(optNoPhoto.blocks.reviews).toMatchObject({ enabled: false, hiddenByTheme: false, compactLockedByTheme: false });
    expect(optNoPhoto.blocks.benefits).toMatchObject({ enabled: true, hiddenByTheme: false, compact: true, compactLockedByTheme: true });
    expect(optNoPhoto.blocks.products).toMatchObject({ enabled: true, hiddenByTheme: false, compact: true, compactLockedByTheme: true });
    expect(optNoPhoto.blocks.atelier).toMatchObject({ enabled: true, hiddenByTheme: false, compact: true, compactLockedByTheme: true });
    expect(optNoPhoto.blocks.delivery).toMatchObject({ enabled: true, hiddenByTheme: false, compact: true, compactLockedByTheme: true });

    const optWithPhoto = deriveHomeEditorState(stored, { optimized: true, deliveryEnabled: false, photo: 'store.webp' });
    expect(optWithPhoto.blocks.delivery).toMatchObject({ compact: false, compactLockedByTheme: true });

    const optDeliveryOn = deriveHomeEditorState(stored, { optimized: true, deliveryEnabled: true });
    expect(optDeliveryOn.blocks.delivery).toMatchObject({ compact: false, compactLockedByTheme: false });

    expect(stored).toEqual(before);
  });
});

describe('previewProducts by the season of the product card', () => {
  const themes = ['spring', 'summer', 'autumn', 'winter', 'halloween', 'christmas'] as const;
  const all = [{ id: 'b', slug: 'bouquets' }, { id: 'g', slug: 'gifts' }] as Category[];
  const item = (id: string, seasons?: Product['seasons'], patch: Partial<Product> = {}) =>
    product(id, { featured: false, seasons, ...patch });
  const ids = (items: Product[], theme: HeroThemeId, pins: string[] = [], count?: number) =>
    previewProducts(items, all, theme, pins, count).map(p => p.id);

  it('orders the theme season, year-round and unmarked products and hides other seasons', () => {
    const items = [
      item('unmarked'), item('empty', []), item('year', ['all']),
      item('two', ['spring', 'winter']), item('summer', ['summer']), item('winter', ['winter']),
    ];
    expect(ids(items, 'winter')).toEqual(['two', 'winter', 'year', 'unmarked', 'empty']);
    expect(ids(items, 'summer')).toEqual(['summer', 'year', 'unmarked', 'empty']);
    expect(ids(items, 'autumn')).toEqual(['year', 'unmarked', 'empty']);
  });

  it('never reads the season from the name, description or tags', () => {
    const items = [
      item('named', undefined, { name: 'Letní slunečnice', description: 'Vánoční kytice', tags: ['halloween'] }),
      item('plain', undefined, { name: 'Kytice' }),
    ];
    for (const theme of themes) expect(ids(items, theme)).toEqual(['named', 'plain']);
  });

  it('lets autumn into Halloween and winter into Christmas, but not back', () => {
    const items = themes.map(theme => item(theme, [theme]));
    expect(ids(items, 'halloween')).toEqual(['halloween', 'autumn']);
    expect(ids(items, 'christmas')).toEqual(['christmas', 'winter']);
    expect(ids(items, 'autumn')).toEqual(['autumn']);
    expect(ids(items, 'winter')).toEqual(['winter']);
  });

  it('prefers recommended products, then bouquets, inside one group only', () => {
    const items = [
      item('gift', undefined, { category: 'g' }), item('bouquet'),
      item('recommended', undefined, { category: 'g', featured: true }), item('season', ['winter'], { category: 'g' }),
    ];
    expect(ids(items, 'winter')).toEqual(['season', 'recommended', 'bouquet', 'gift']);
  });

  it('keeps pins first in their order, even of another season, and skips sold out products', () => {
    const items = [
      item('winter', ['winter']), item('sold', ['winter'], { stockQuantity: 0 }), item('off', ['winter'], { inStock: false }),
      item('summer', ['summer']), item('plain'),
    ];
    expect(ids(items, 'winter', ['summer', 'sold', 'plain'])).toEqual(['summer', 'plain', 'winter']);
    expect(ids(items, 'default', ['plain', 'sold', 'winter'])).toEqual(['plain', 'winter']);
    expect(ids(items.slice(1, 4), 'winter')).toEqual([]);
  });

  it.each([4, 8, 12])('fills exactly %i places of a large catalogue', count => {
    const items = themes.flatMap(theme => Array.from({ length: 6 }, (_, i) => item(theme + i, [theme])))
      .concat(Array.from({ length: 10 }, (_, i) => item('plain' + i)));
    for (const theme of themes) {
      const picks = ids(items, theme, [], count);
      expect(picks).toHaveLength(count);
      expect(picks.slice(0, 6).every(id => id.startsWith(theme))).toBe(true);
    }
    expect(ids(items, 'winter')).toHaveLength(8);
  });
});
