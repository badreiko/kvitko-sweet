import { describe, expect, it } from 'vitest';
import type { Category } from '@/firebase/services/categoryService';
import type { Product } from '@/firebase/services/productService';
import { homeDraft } from './homeDraft';
import {
  autumnPreview, christmasPreview, halloweenPreview, springPreview, summerPreview, winterPreview,
} from './homePreview';
import { normalizeHomePage } from './homePage';
import { configureTheme, defaultPresentation } from './homePreview';
import { optimizedHomePage, previewProducts } from './optimizedPreview';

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
    const products = [...new Set(['Růže', 'Jarní romance', expected])].map(name => product(name));
    const picks = previewProducts(products, categories, theme, []);
    const page = optimizedHomePage(normalizeHomePage(original.homePage), original.deliveryEnabled);
    const result = { ...original, homePage: page };
    expect(picks[0]?.id).toBe(expected);
    if (theme !== 'spring') expect(picks.map(p => p.id)).not.toContain('Jarní romance');
    expect(result.homePage?.order.slice(0, 6)).toEqual(['hero', 'benefits', 'products', 'categories', 'delivery', 'atelier']);
    expect(result.homePage?.compact).toEqual(expect.arrayContaining(['benefits', 'products', 'atelier', 'delivery']));
    expect(result.homePage?.hidden).toEqual(expect.arrayContaining(['blog', 'occasions']));
    expect(result.address).toBe(draft.address);
    expect(result.openingHours).toEqual(draft.openingHours);
    expect(result.deliveryEnabled).toBe(false);
    expect(result.heroSettings?.themes[theme]?.scene).toEqual(original.heroSettings?.themes[theme]?.scene);
    expect(original).toEqual(before);
  });

  it('does not fill a holiday selection with summer flowers or wedding bouquets', () => {
    const items = [product('Slunečnice'), product('Bílá elegance', { category: 'wedding', tags: ['christmas'] }),
      product('Monstera', { category: 'plants', tags: ['christmas'] }),
      product('Růžový sen'), product('Dárkový koš', { category: 'gifts' })];
    expect(previewProducts(items, categories, 'winter', []).map(p => p.name)).toEqual(['Růžový sen']);
    expect(previewProducts(items, categories, 'christmas', []).map(p => p.name)).toEqual(['Růžový sen', 'Dárkový koš']);
    expect(previewProducts(items, categories, 'summer', [])[0].name).toBe('Slunečnice');
  });

  it('respects manual order, stock and seasonal tags, excluding unrelated plants', () => {
    const products = [
      product('Ficus', { category: 'plants' }), product('Zima', { stockQuantity: 0 }),
      product('Dárky', { category: 'gifts', tags: ['winter'] }), product('Růže'), product('Tulipán', { inStock: false }),
      product('Bílá'), product('Čajová růže'), product('Kytice'),
    ];
    expect(previewProducts(products, categories, 'winter', ['Růže', 'Zima', 'Tulipán', 'Kytice']).map(p => p.name))
      .toEqual(['Růže', 'Kytice', 'Dárky', 'Bílá']);
    expect(previewProducts(products.slice(0, 2), categories, 'winter', [])).toEqual([]);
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
});
