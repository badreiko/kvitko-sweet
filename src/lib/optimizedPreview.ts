import type { Category } from '@/firebase/services/categoryService';
import type { Product, ProductSeason } from '@/firebase/services/productService';
import type { HeroThemeId } from '@/firebase/services/settingsService';
import { productLimit } from './cartUtils';
import { HOME_BLOCKS, type HomePageSettings, type HomeBlock } from './homePage';

const order: HomeBlock[] = [
  'hero', 'benefits', 'products', 'categories', 'delivery', 'atelier', 'reviews', 'closing', 'occasions', 'blog',
];

// Праздник внутри сезона: осенний букет уместен на Хэллоуин, зимний — на Рождество.
const parentSeason: Partial<Record<HeroThemeId, ProductSeason>> = { halloween: 'autumn', christmas: 'winter' };

// Сезон задаётся только полем «Sezóna» в карточке товара, название и описание не читаются.
// Порядок: закреплённые, товары сезона темы, круглогодичные, товары без отметки.
// Внутри группы сначала рекомендуемые, затем букеты. Товары только другого сезона не показываются.
export function previewProducts(products: Product[], categories: Category[], theme: HeroThemeId, pins: string[], count = 8) {
  const available = products.filter(p => productLimit(p) > 0);
  const selected = available.filter(p => pins.includes(p.id)).sort((a, b) => pins.indexOf(a.id) - pins.indexOf(b.id));
  if (theme === 'default') return selected;
  const bouquets = new Set(categories.filter(c => ['bouquets', 'kytice'].includes(c.slug)).map(c => c.id));
  const parent = parentSeason[theme];
  const ranked = available.flatMap(product => {
    if (pins.includes(product.id)) return [];
    const marked = product.seasons ?? [];
    const group = marked.includes(theme) ? 8
      : marked.includes('all') || (parent && marked.includes(parent)) ? 4
        : marked.length ? null : 0;
    if (group === null) return [];
    return [{ product, score: group + (product.featured ? 2 : 0) + Number(bouquets.has(product.category)) }];
  }).sort((a, b) => b.score - a.score);
  return [...selected, ...ranked.map(entry => entry.product)].slice(0, count);
}

// Вычисляется и на витрине, и в iframe. Общая структура остаётся редактируемой.
export function optimizedHomePage(
  page: HomePageSettings, deliveryEnabled?: boolean, photo?: string, productCount = 8,
): HomePageSettings {
  const hidden = [...new Set<HomeBlock>([...page.hidden, 'occasions', 'blog'])];
  if (hidden.length === order.length) return page;
  const compact = new Set<HomeBlock>([...page.compact, 'benefits', 'products', 'atelier']);
  if (!deliveryEnabled) {
    if (photo) compact.delete('delivery');
    else compact.add('delivery');
  }
  return { ...page, hidden, order: [...order], compact: [...compact], productCount };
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
  options: { optimized: boolean; deliveryEnabled?: boolean; photo?: string; productCount?: number },
): EffectiveHomeEditorState {
  const { optimized, deliveryEnabled, photo, productCount } = options;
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

  const effectivePage = optimizedHomePage(page, deliveryEnabled, photo, productCount);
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
