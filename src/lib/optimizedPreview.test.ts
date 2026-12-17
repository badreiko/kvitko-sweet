import { describe, expect, it } from 'vitest';
import type { Category } from '@/firebase/services/categoryService';
import type { Product } from '@/firebase/services/productService';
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
    expect(optNoPhoto.effectivePage.productCount).toBe(4);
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

describe('previewProducts season matching and neutral categories', () => {
  const allCategories = [
    { id: 'c-bouquets', slug: 'bouquets' },
    { id: 'c-kytice', slug: 'kytice' },
    { id: 'c-ruze', slug: 'ruze' },
    { id: 'c-boxes', slug: 'flower-boxes' },
    { id: 'c-wedding', slug: 'wedding' },
    { id: 'c-plants', slug: 'plants' },
    { id: 'c-gifts', slug: 'gifts' },
  ] as Category[];

  const item = (id: string, name: string, patch: Partial<Product> = {}): Product => ({
    id,
    name,
    category: 'c-bouquets',
    price: 490,
    description: '',
    featured: false,
    inStock: true,
    stockQuantity: 10,
    imageUrl: '',
    createdAt: new Date(0),
    ...patch,
  });

  it('does not treat "letos/letosni/letiste" as summer and does not exclude them from other seasons', () => {
    const letos = item('letos', 'Novinka letos', { description: 'Letošní hit u letiště', featured: true });
    const letosni = item('letosni', 'Letošního roku výběr');
    const explicitSummer = item('real-summer', 'Letní vánek');

    // In summer, explicit summer ranks above "Novinka letos"
    const summerPicks = previewProducts([letos, letosni, explicitSummer], allCategories, 'summer', []);
    expect(summerPicks[0]?.id).toBe('real-summer');

    // In every other season, "letos" / "letosni" are NOT excluded as summer products
    for (const theme of ['spring', 'autumn', 'winter', 'halloween', 'christmas'] as const) {
      const ids = previewProducts([letos, letosni], allCategories, theme, []).map(p => p.id);
      expect(ids).toEqual(['letos', 'letosni']);
    }
  });

  it('avoids false season matches on ordinary words across all seasons', () => {
    const tricky = [
      item('jaroslav', 'Kytice pro Jaroslava'),
      item('zimolez', 'Větev zimolezu'),
      item('zimostraz', 'Zimostráz v kytici'),
      item('fallen', 'Fallen petals'),
      item('falling', 'Falling leaves'),
      item('hallowed', 'Hallowed garden'),
      item('adventure', 'Floral adventure'),
    ];
    // None of these should be excluded from any season due to a false seasonal match
    for (const theme of ['spring', 'summer', 'autumn', 'winter', 'halloween', 'christmas'] as const) {
      const picks = previewProducts(tricky, allCategories, theme, []);
      expect(picks).toHaveLength(4);
    }
    // And none should outrank a real explicit product for each season
    const explicitSpring = item('exp-spring', 'Jarní kytice');
    expect(previewProducts([tricky[0], explicitSpring], allCategories, 'spring', [])[0]?.id).toBe('exp-spring');

    const explicitWinter = item('exp-winter', 'Zimní kytice');
    expect(previewProducts([tricky[1], tricky[2], explicitWinter], allCategories, 'winter', [])[0]?.id).toBe('exp-winter');

    const explicitAutumn = item('exp-autumn', 'Podzimní kytice');
    expect(previewProducts([tricky[3], tricky[4], explicitAutumn], allCategories, 'autumn', [])[0]?.id).toBe('exp-autumn');

    const explicitHalloween = item('exp-halloween', 'Halloweenská kytice');
    expect(previewProducts([tricky[5], explicitHalloween], allCategories, 'halloween', [])[0]?.id).toBe('exp-halloween');

    const explicitChristmas = item('exp-christmas', 'Vánoční kytice');
    expect(previewProducts([tricky[6], explicitChristmas], allCategories, 'christmas', [])[0]?.id).toBe('exp-christmas');
  });

  it.each([
    ['spring', ['Jaro v kytici', 'Kytice na jaře', 'Jarní nálada', 'Velikonoce doma', 'Velikonoční kytice']],
    ['summer', ['Léto ve váze', 'Letní kytice', 'Kytice v létě', 'Barvy léta', 'Výběr letních květin']],
    ['autumn', ['Podzim v barvách', 'Podzimní kytice', 'Vazba na podzim', 'Barvy podzimu']],
    ['winter', ['Zima přichází', 'Kytice v zimě', 'Zimní kouzlo', 'Vůně zimních dní']],
    ['halloween', ['Halloween edice', 'Halloweenská vazba', 'Dušičky vzpomínka', 'Strašidelná kytice']],
    ['christmas', ['Vánoce v květech', 'Vánoční pohoda', 'Kytice o Vánocích', 'Adventní výzdoba', 'Silvestr kytice']],
  ] as const)('matches Czech inflections for %s and ranks them above a neutral bouquet', (theme, phrases) => {
    const neutral = item('neutral', 'Klasická vazba', { featured: true });
    for (const phrase of phrases) {
      const candidate = item('cand', phrase, { category: 'c-ruze' });
      const picks = previewProducts([neutral, candidate], allCategories, theme, []);
      expect(picks[0]?.id).toBe('cand');
    }
  });

  it('uses custom categories as neutral fillers ranked below bouquets/kytice at equal relevance', () => {
    const customBox = item('box', 'Květinový box Elegance', { category: 'c-boxes', featured: true });
    const customRose = item('rose', 'Kytička rudých růží', { category: 'c-ruze', featured: false });
    const kytice = item('kyt', 'Denní vazba', { category: 'c-kytice', featured: false });
    const bouquet = item('bqt', 'Klasická kytice', { category: 'c-bouquets', featured: true });

    const picks = previewProducts([customBox, customRose, kytice, bouquet], allCategories, 'winter', []);
    expect(picks.map(p => p.id)).toEqual(['bqt', 'kyt', 'box', 'rose']);
  });

  it('keeps all exclusions intact including gifts and named gifts outside Christmas', () => {
    const items = [
      item('wed-slug', 'Kytice snů', { category: 'c-wedding' }),
      item('wed-desc', 'Bílá kytice', { category: 'c-ruze', description: 'Svatební kytice pro nevěstu' }),
      item('plant-slug', 'Fíkus', { category: 'c-plants' }),
      item('plant-desc', 'Zelený kout', { category: 'c-ruze', description: 'Pokojová monstera v květináči' }),
      item('gift-slug', 'Sladké potěšení', { category: 'c-gifts' }),
      item('gift-kos', 'Dárkový koš Deluxe', { category: 'c-bouquets' }),
      item('gift-box', 'Čokoládový box', { category: 'c-boxes' }),
      item('other-season', 'Vánoční hvězda', { category: 'c-bouquets' }),
      item('tulip', 'Tulipánová kytice', { category: 'c-ruze' }),
      item('narcis', 'Narcisový sen', { category: 'c-boxes' }),
      item('sunflower', 'Slunečnicová radost', { category: 'c-ruze' }),
      item('oos', 'Dostupnost 0', { category: 'c-bouquets', stockQuantity: 0 }),
      item('oos-flag', 'Vyprodáno', { category: 'c-bouquets', inStock: false }),
      item('ok', 'Jemná kytice', { category: 'c-ruze' }),
    ];

    expect(previewProducts(items, allCategories, 'winter', []).map(p => p.id)).toEqual(['ok']);
    expect(previewProducts(items, allCategories, 'spring', []).map(p => p.id)).toEqual(['tulip', 'narcis', 'ok']);
    expect(previewProducts(items, allCategories, 'summer', []).map(p => p.id)).toEqual(['sunflower', 'ok']);
    expect(previewProducts(items, allCategories, 'autumn', []).map(p => p.id)).toEqual(['sunflower', 'ok']);

    // Gifts and named gifts ARE eligible on Christmas (ranked after explicit / matching / bouquets)
    const christmasIds = previewProducts(items, allCategories, 'christmas', []).map(p => p.id);
    expect(christmasIds[0]).toBe('other-season');
    expect(christmasIds).toContain('gift-slug');
  });

  it('respects pins order, drops out-of-stock pins, and returns only pins for default theme', () => {
    const items = [
      item('p1', 'První', { category: 'c-ruze' }),
      item('p2', 'Druhý', { category: 'c-boxes', stockQuantity: 0 }),
      item('p3', 'Třetí', { category: 'c-wedding' }),
      item('p4', 'Čtvrtý', { category: 'c-bouquets' }),
    ];
    expect(previewProducts(items, allCategories, 'default', ['p3', 'p2', 'p1']).map(p => p.id))
      .toEqual(['p3', 'p1']);
    expect(previewProducts(items, allCategories, 'autumn', ['p3', 'p2', 'p1']).map(p => p.id))
      .toEqual(['p3', 'p1', 'p4']);
  });

  it('selects 4 fitting products for each of the six themes on a realistic 29-product catalogue', () => {
    const catalogue: Product[] = [
      // Bouquets & kytice (8)
      item('b1', 'Jarní tulipány', { category: 'c-bouquets', featured: true }),
      item('b2', 'Velikonoční radost', { category: 'c-kytice', description: 'Kytice na jaře plná narcisů' }),
      item('b3', 'Letní slunečnice', { category: 'c-bouquets', featured: true }),
      item('b4', 'Vůně léta', { category: 'c-kytice', description: 'Kopretiny a gerbery v létě' }),
      item('b5', 'Podzimní harmonie', { category: 'c-bouquets', description: 'Chryzantémy a šípek na podzim' }),
      item('b6', 'Zimní elegance', { category: 'c-kytice', description: 'Bílá vazba s eukalyptem v zimě' }),
      item('b7', 'Vánoční věnec', { category: 'c-bouquets', description: 'Jedle a jmelí o Vánocích', featured: true }),
      item('b8', 'Novinka letos', { category: 'c-bouquets', description: 'Oblíbený výběr letošního roku', featured: true }),
      // Custom categories: ruze & flower-boxes (9)
      item('r1', 'Růže pro radost', { category: 'c-ruze', featured: true }),
      item('r2', 'Pivoňkový sen', { category: 'c-ruze', description: 'Růžové pivoňky a šeřík' }),
      item('r3', 'Gerbery v boxu', { category: 'c-boxes', description: 'Veselé gerbery a chrpy' }),
      item('r4', 'Oranžový podzim', { category: 'c-boxes', description: 'Jiřiny a vřes' }),
      item('r5', 'Halloweenský box', { category: 'c-boxes', description: 'Temně fialová dýňová vazba' }),
      item('r6', 'Dušičková vzpomínka', { category: 'c-ruze', description: 'Vínové a oranžové květy' }),
      item('r7', 'Bílý box Anemon', { category: 'c-boxes', description: 'Bílá anemona a stříbrný eukalyptus' }),
      item('r8', 'Adventní svícen', { category: 'c-boxes', description: 'Červená a zlatá výzdoba' }),
      item('r9', 'Silvestrovský přípitek', { category: 'c-ruze', description: 'Zlatá slavnostní vazba' }),
      // Extra neutral / subtle seasonal fillers (4)
      item('f1', 'Vínový šarm', { category: 'c-kytice', description: 'Vínové a oranžové tóny' }),
      item('f2', 'Temná noc', { category: 'c-boxes', description: 'Fialová a černá kytice' }),
      item('f3', 'Sluneční paprsek', { category: 'c-ruze', description: 'Slunečnice a dahlia' }),
      item('f4', 'Zimolez v kytici', { category: 'c-kytice', description: 'Jemná kytice se zimolezem' }),
      // Wedding (2) — must be excluded without season word
      item('w1', 'Svatební kytice bílá', { category: 'c-wedding', featured: true }),
      item('w2', 'Kytice pro nevěstu', { category: 'c-bouquets', description: 'Svatební kytice s růžemi' }),
      // Plants (2) — must be excluded without season word
      item('pl1', 'Monstera Deliciosa', { category: 'c-plants', featured: true }),
      item('pl2', 'Ficus Benjamina', { category: 'c-plants', description: 'Pokojová rostlina' }),
      // Gifts (2) — eligible only on Christmas
      item('g1', 'Dárkový koš', { category: 'c-gifts', featured: true }),
      item('g2', 'Čokoládový box', { category: 'c-boxes', featured: true }),
      // Out of stock (2) — always excluded
      item('o1', 'Jarní louka', { category: 'c-bouquets', inStock: false }),
      item('o2', 'Vánoční hvězda', { category: 'c-bouquets', stockQuantity: 0 }),
    ];
    expect(catalogue).toHaveLength(29);

    const forbiddenAlways = new Set(['w1', 'w2', 'pl1', 'pl2', 'o1', 'o2']);
    const gifts = new Set(['g1', 'g2']);

    for (const theme of ['spring', 'summer', 'autumn', 'winter', 'halloween', 'christmas'] as const) {
      const picks = previewProducts(catalogue, allCategories, theme, []);
      expect(picks).toHaveLength(4);
      const ids = picks.map(p => p.id);
      for (const id of ids) {
        expect(forbiddenAlways.has(id)).toBe(false);
        if (theme !== 'christmas') expect(gifts.has(id)).toBe(false);
      }
    }

    expect(previewProducts(catalogue, allCategories, 'spring', []).map(p => p.id))
      .toEqual(expect.arrayContaining(['b1', 'b2', 'r2']));
    expect(previewProducts(catalogue, allCategories, 'summer', []).map(p => p.id))
      .toEqual(expect.arrayContaining(['b3', 'b4', 'r3', 'f3']));
    expect(previewProducts(catalogue, allCategories, 'autumn', []).map(p => p.id))
      .toEqual(expect.arrayContaining(['b5', 'r4']));
    expect(previewProducts(catalogue, allCategories, 'winter', []).map(p => p.id))
      .toEqual(expect.arrayContaining(['b6', 'r7']));
    expect(previewProducts(catalogue, allCategories, 'halloween', []).map(p => p.id))
      .toEqual(expect.arrayContaining(['r5', 'r6', 'f1', 'f2']));
    expect(previewProducts(catalogue, allCategories, 'christmas', []).map(p => p.id))
      .toEqual(expect.arrayContaining(['b7', 'r8', 'r9']));
  });
});
