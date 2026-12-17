import type { Category } from '@/firebase/services/categoryService';
import type { Product } from '@/firebase/services/productService';
import type { HeroThemeId } from '@/firebase/services/settingsService';
import { productLimit } from './cartUtils';
import type { HomePageSettings, HomeBlock } from './homePage';

const order: HomeBlock[] = [
  'hero', 'benefits', 'products', 'categories', 'delivery', 'atelier', 'reviews', 'closing', 'occasions', 'blog',
];

// Явные сезонные метки важнее названий цветов. Остаток заполняем нейтральными букетами.
const seasons = {
  spring: /\b(jarni|jaro|spring|velikonoc)/,
  summer: /\b(letni|leto|summer)/,
  autumn: /\b(podzim|autumn|fall\b)/,
  winter: /\b(zimni|zima|winter)/,
  halloween: /\b(hallow|dusick|strasidel)/,
  christmas: /\b(vanoc|christmas|advent|silvestr|xmas)/,
};
const flowers = {
  spring: /tulipan|narcis|serik|pivon|pryskyrnik|ruzov/,
  summer: /slunecnic|kopretin|chrp|gerber|dahlia/,
  autumn: /chryzant|jir[iy]n|sipek|oranzov|vinov|vres/,
  winter: /\bbil[aeyou]|anemon|amaryl|eukalypt|stribrn/,
  halloween: /dyne|dynov|oranzov|vinov|fialov|temn|cern/,
  christmas: /jedl[eoi]|jmeli|amaryl|venec|cerven|zlata|zlaty/,
};

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function previewProducts(products: Product[], categories: Category[], theme: HeroThemeId, pins: string[]) {
  const available = products.filter(p => productLimit(p) > 0);
  const selected = available.filter(p => pins.includes(p.id)).sort((a, b) => pins.indexOf(a.id) - pins.indexOf(b.id));
  if (theme === 'default') return selected;
  const slugs = new Map(categories.map(c => [c.id, c.slug]));
  const ranked = available.flatMap(product => {
    if (pins.includes(product.id)) return [];
    const description = normalize([product.name, product.description].join(' '));
    const text = normalize([description, ...(product.tags ?? []), ...(product.occasions ?? [])].join(' '));
    const explicit = seasons[theme].test(text);
    // У универсальных подарков встречаются широкие теги. Свадебные букеты
    // и комнатные растения без сезонного описания оставляем для ручного выбора.
    const slug = slugs.get(product.category) ?? product.category;
    const namedGift = /darkovy kos|cokoladovy box/.test(description);
    if (!seasons[theme].test(description) && !namedGift && (['wedding', 'plants'].includes(slug) ||
      /svatebni|pokojov|monstera|ficus/.test(description))) return [];
    if (!explicit && Object.values(seasons).some(pattern => pattern.test(text))) return [];
    const bouquet = ['bouquets', 'kytice'].includes(slug) && !namedGift;
    const gift = theme === 'christmas' && (slug === 'gifts' || namedGift);
    if (!explicit && !bouquet && !gift) return [];
    if (!explicit && theme !== 'summer' && theme !== 'autumn' && /slunecnic|sunflower/.test(text)) return [];
    if (!explicit && theme !== 'spring' && /tulipan|narcis/.test(text)) return [];
    const score = (explicit ? 8 : 0) + (flowers[theme].test(text) ? 4 : 0) + (bouquet ? 2 : 0) + Number(!!product.featured);
    return [{ product, score }];
  }).sort((a, b) => b.score - a.score);
  return [...selected, ...ranked.map(entry => entry.product)].slice(0, 4);
}

// Вычисляется и на витрине, и в iframe. Общая структура остаётся редактируемой.
export function optimizedHomePage(page: HomePageSettings, deliveryEnabled?: boolean, photo?: string): HomePageSettings {
  const hidden = [...new Set<HomeBlock>([...page.hidden, 'occasions', 'blog'])];
  if (hidden.length === order.length) return page;
  const compact = new Set<HomeBlock>([...page.compact, 'benefits', 'products', 'atelier']);
  if (!deliveryEnabled) {
    if (photo) compact.delete('delivery');
    else compact.add('delivery');
  }
  return { ...page, hidden, order: [...order], compact: [...compact], productCount: Math.min(4, page.productCount) };
}
