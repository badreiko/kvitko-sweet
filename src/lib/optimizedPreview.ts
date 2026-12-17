import type { Category } from '@/firebase/services/categoryService';
import type { Product } from '@/firebase/services/productService';
import type { HeroThemeId } from '@/firebase/services/settingsService';
import { productLimit } from './cartUtils';
import { HOME_BLOCKS, type HomePageSettings, type HomeBlock } from './homePage';

const order: HomeBlock[] = [
  'hero', 'benefits', 'products', 'categories', 'delivery', 'atelier', 'reviews', 'closing', 'occasions', 'blog',
];

// Явные сезонные метки важнее названий цветов. Границы слов и чешские падежи
// исключают ложные совпадения («letos/letiste», «zimolez», «Jaroslav», «fallen», «adventure»).
const seasons = {
  spring: /\b(jar(?:o|a|u|e|em)|jarni(?:ho|mu|ch|mi|m)?|velikonoc[a-z]*|spring)\b/,
  summer: /\b(let(?:o|a|u|e|em)|letni(?:ho|mu|ch|mi|m)?|summer)\b/,
  autumn: /\b(podzim[a-z]*|autumn(?:al)?|fall)\b/,
  winter: /\b(zim(?:a|y|e|u|ou)|zimni(?:ho|mu|ch|mi|m)?|winter)\b/,
  halloween: /\b(halloween[a-z]*|dusic(?:ek|k[a-z]*)|strasidel[a-z]*)\b/,
  christmas: /\b(vanoc[a-z]*|advent(?:u|em|ni(?:ho|mu|ch|mi|m)?)?|silvestr[a-z]*|christmas|xmas)\b/,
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
    const isGift = slug === 'gifts' || namedGift;
    if (!explicit && isGift && theme !== 'christmas') return [];
    const bouquet = ['bouquets', 'kytice'].includes(slug) && !namedGift;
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

export interface EffectiveBlockState {
  enabled: boolean;
  hiddenByTheme: boolean;
  compact: boolean;
  compactLockedByTheme: boolean;
}

export interface EffectiveHomeEditorState {
  optimized: boolean;
  effectivePage: HomePageSettings;
  orderLocked: boolean;
  productsLocked: boolean;
  blocks: Record<HomeBlock, EffectiveBlockState>;
}

/**
 * Derives the effective storefront state for the structure editor by probing
 * `optimizedHomePage()` directly, without duplicating its override rules.
 */
export function deriveHomeEditorState(
  page: HomePageSettings,
  options: { optimized: boolean; deliveryEnabled?: boolean; photo?: string },
): EffectiveHomeEditorState {
  const { optimized, deliveryEnabled, photo } = options;
  if (!optimized) {
    const blocks = Object.fromEntries(
      HOME_BLOCKS.map(block => [block, {
        enabled: !page.hidden.includes(block),
        hiddenByTheme: false,
        compact: page.compact.includes(block),
        compactLockedByTheme: false,
      }]),
    ) as Record<HomeBlock, EffectiveBlockState>;
    return {
      optimized: false,
      effectivePage: page,
      orderLocked: false,
      productsLocked: false,
      blocks,
    };
  }

  const effectivePage = optimizedHomePage(page, deliveryEnabled, photo);
  const reversed = optimizedHomePage({ ...page, order: [...page.order].reverse() }, deliveryEnabled, photo);
  const orderLocked = effectivePage.order.every((block, idx) => reversed.order[idx] === block);

  const blocks = Object.fromEntries(
    HOME_BLOCKS.map(block => {
      const withoutHidden = optimizedHomePage(
        { ...page, hidden: page.hidden.filter(b => b !== block) },
        deliveryEnabled,
        photo,
      );
      const hiddenByTheme = effectivePage.hidden.includes(block) && withoutHidden.hidden.includes(block);

      const withFull = optimizedHomePage(
        { ...page, compact: page.compact.filter(b => b !== block) },
        deliveryEnabled,
        photo,
      );
      const withCompact = optimizedHomePage(
        { ...page, compact: [...new Set([...page.compact, block])] },
        deliveryEnabled,
        photo,
      );
      const compactLockedByTheme = withFull.compact.includes(block) === withCompact.compact.includes(block);

      return [block, {
        enabled: !effectivePage.hidden.includes(block),
        hiddenByTheme,
        compact: effectivePage.compact.includes(block),
        compactLockedByTheme,
      }];
    }),
  ) as Record<HomeBlock, EffectiveBlockState>;

  return {
    optimized: true,
    effectivePage,
    orderLocked,
    productsLocked: true,
    blocks,
  };
}
