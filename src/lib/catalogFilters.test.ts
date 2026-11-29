import { describe, expect, it } from 'vitest';
import { effectivePrice, originalPrice, normalizePriceRange } from './catalogFilters';
import { countBy, resolveCategorySlug, filtersToParams, matchesFilters, priceCeiling, productsLabel, readFilters, sortProducts, type CatalogProduct } from './catalogFilters';

const categories = [
  { id: 'c1', slug: 'kytice', name: 'Kytice' },
  { id: 'c2', slug: 'darky', name: 'Dárky' },
];

const products: CatalogProduct[] = [
  { id: '1', name: 'Růžový sen', price: 1290, category: 'c1', occasions: ['birthday'], featured: true },
  { id: '2', name: 'Slunečnice', price: 790, category: 'c1' },
  { id: '3', name: 'Dárkový koš', price: 2490, category: 'c2', occasions: ['thanks', 'birthday'] },
];

const base = readFilters(undefined, new URLSearchParams());

describe('catalog filters', () => {
  it.each([
    ['2000-500', 500, 2000],
    ['-800', null, 800],
    ['500-', 500, null],
    ['0-900.50', 0, 900.5],
    ['-', null, null],
  ])('normalizes valid range %s', (cena, priceMin, priceMax) => {
    expect(readFilters(undefined, new URLSearchParams({ cena: String(cena) })))
      .toMatchObject({ priceMin, priceMax });
  });

  it.each(['-100-500', 'abc-', '500', '1-2-3', '100--500', 'NaN-900', '0-Infinity', '1e2-500', '.5-900', ' 1-2', '1.-2'])('rejects malformed range %s', cena => {
    expect(readFilters(undefined, new URLSearchParams({ cena })))
      .toMatchObject({ priceMin: null, priceMax: null });
  });

  it('clamps and swaps ranges only against an available ceiling', () => {
    expect(normalizePriceRange({ priceMin: 2000, priceMax: 500 }, 1500)).toEqual({ priceMin: 500, priceMax: 1500 });
    expect(normalizePriceRange({ priceMin: -50, priceMax: 2000 }, 1500)).toEqual({ priceMin: 0, priceMax: 1500 });
    expect(normalizePriceRange({ priceMin: 500, priceMax: 1500 }, null)).toEqual({ priceMin: 500, priceMax: 1500 });
    expect(normalizePriceRange({ priceMin: 2000, priceMax: 500 }, null)).toEqual({ priceMin: 500, priceMax: 2000 });
    expect(normalizePriceRange({ priceMin: -50, priceMax: null }, null)).toEqual({ priceMin: 0, priceMax: null });
    expect(normalizePriceRange({ priceMin: NaN, priceMax: Infinity }, null)).toEqual({ priceMin: null, priceMax: null });
  });

  it('preserves the raw query category alongside other filters only when supplied', () => {
    const filters = { ...base, query: 'ruze', priceMax: 900, sort: 'name' as const };
    const params = filtersToParams(filters, { category: ' Kytice ' });
    expect(params.get('category')).toBe(' Kytice ');
    expect(readFilters(undefined, params)).toMatchObject({ category: 'Kytice', query: 'ruze', priceMax: 900, sort: 'name' });
    expect(filtersToParams(filters).has('category')).toBe(false);
    expect(filtersToParams(filters, { category: '' }).get('category')).toBe('');
  });

  it.each([800, 400, 0, undefined, NaN, Infinity])('uses current price regardless of original price %s', discountPrice => {
    const product: CatalogProduct = { id: 'sale', name: 'Sale', category: 'c1', price: 500, discountPrice };
    const other = { ...product, id: 'other', price: 600, discountPrice: 1000 };
    expect(effectivePrice(product)).toBe(500);
    expect(originalPrice(product)).toBe(discountPrice === 800 ? 800 : null);
    expect(matchesFilters(product, { ...base, priceMin: 500, priceMax: 500 }, { categories })).toBe(true);
    expect(matchesFilters(product, { ...base, priceMax: 499 }, { categories })).toBe(false);
    expect(matchesFilters(product, { ...base, priceMin: 501 }, { categories })).toBe(false);
    expect(sortProducts([other, product], 'price-asc').map(item => item.id)).toEqual(['sale', 'other']);
    expect(sortProducts([product, other], 'price-desc').map(item => item.id)).toEqual(['other', 'sale']);
    expect(priceCeiling([product])).toBe(500);
  });

  it('does not treat an equal original price as a discount', () => {
    expect(originalPrice({ price: 500, discountPrice: 500 })).toBeNull();
  });

  it('reads new and legacy query parameters', () => {
    const filters = readFilters('kytice', new URLSearchParams('occasion=Birthday&sort=price-asc&cena=500-1500&q=ruze'));
    expect(filters).toEqual({ category: 'kytice', occasion: 'birthday', query: 'ruze', sort: 'price-asc', priceMin: 500, priceMax: 1500 });
    expect(readFilters(undefined, new URLSearchParams('razeni=nonsense&cena=abc-')).sort).toBe('featured');
    expect(readFilters(undefined, new URLSearchParams('cena=-800')).priceMin).toBeNull();
  });

  it('writes only non-default parameters', () => {
    expect(filtersToParams({ ...base }).toString()).toBe('');
    expect(filtersToParams({ ...base, occasion: 'wedding', priceMax: 900, sort: 'name' }).toString()).toBe('prilezitost=wedding&cena=-900&razeni=name');
  });

  it('does not hide products above 2000 Kč', () => {
    expect(priceCeiling(products)).toBe(2500);
    expect(products.filter(product => matchesFilters(product, base, { categories }))).toHaveLength(3);
  });

  it('filters strictly by occasion and ignores diacritics in search', () => {
    const byOccasion = products.filter(product => matchesFilters(product, { ...base, occasion: 'birthday' }, { categories }));
    expect(byOccasion.map(product => product.id)).toEqual(['1', '3']);
    const search = products.filter(product => matchesFilters(product, { ...base, query: 'ruzovy' }, { categories }));
    expect(search.map(product => product.id)).toEqual(['1']);
  });

  it('counts per category and occasion with the other filters applied', () => {
    const counts = countBy(products, { ...base, occasion: 'birthday' }, categories);
    expect(counts.categories).toEqual({ kytice: 1, darky: 1 });
    expect(counts.occasions.thanks).toBe(1);
    expect(counts.all).toBe(2);
  });

  it('sorts and pluralises', () => {
    expect(sortProducts(products, 'price-desc')[0].id).toBe('3');
    expect(sortProducts(products, 'featured')[0].id).toBe('1');
    expect(productsLabel(1)).toBe('1 produkt');
    expect(productsLabel(3)).toBe('3 produkty');
    expect(productsLabel(8)).toBe('8 produktů');
  });

  it('resolves categories by slug or Czech name', () => {
    const cats = [{ id: 'c1', slug: 'bouquets', name: 'Kytice' }, { id: 'c2', slug: 'plants', name: 'Pokojové rostliny' }];
    expect(resolveCategorySlug('bouquets', cats)).toBe('bouquets');
    expect(resolveCategorySlug('kytice', cats)).toBe('bouquets');
    expect(resolveCategorySlug('pokojove-rostliny', cats)).toBe('plants');
    expect(resolveCategorySlug('neznamo', cats)).toBe('neznamo');
  });
});
