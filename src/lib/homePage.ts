import type { Flower } from '@/firebase/services/flowerService';
import type { HeroSettings, SiteSettings } from '@/firebase/services/settingsService';
import type { AtelierFlower } from './bouquetAtelier';
import type { Product } from '@/firebase/services/productService';
import type { Category } from '@/firebase/services/categoryService';
import type { DeliveryZone } from '@/firebase/services/deliverySettingsService';
import { productLimit } from './cartUtils';
import { CATALOG_OCCASIONS, matchesFilters, readFilters } from './catalogFilters';

export const HOME_BLOCKS = [
  'hero', 'benefits', 'occasions', 'products', 'delivery', 'atelier',
  'categories', 'reviews', 'blog', 'closing',
] as const;
export type HomeBlock = typeof HOME_BLOCKS[number];
export const HOME_OCCASIONS = CATALOG_OCCASIONS.filter(o => o.key !== 'general');

export interface HomePageSettings {
  order: HomeBlock[];
  hidden: HomeBlock[];
  compact: HomeBlock[];
  pins: string[];
  productCount: number;
  disabledOccasions: string[];
  benefits: { title: string; text: string }[];
  articleId: string;
  cutoff: string;
}

const benefits = [
  { title: 'Čerstvé květiny', text: 'Z ranního trhu, každý den.' },
  { title: 'Ruční výroba', text: 'Každá kytice tvořená s láskou.' },
  { title: '', text: 'Po celé Praze a okolí.' },
];

function strings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && !!id.trim()))] : [];
}

function blocks(value: unknown) {
  return strings(value).filter((key): key is HomeBlock => HOME_BLOCKS.some(id => id === key));
}

// Неизвестные ключи и дубликаты из старого документа не должны ломать главную.
export function normalizeHomePage(value?: Partial<HomePageSettings> | null): HomePageSettings {
  const count = value?.productCount;
  const cutoff = value?.cutoff;
  const hidden = blocks(value?.hidden);
  return {
    order: [...new Set([...blocks(value?.order), ...HOME_BLOCKS])],
    hidden: hidden.length === HOME_BLOCKS.length ? hidden.filter(b => b !== 'hero') : hidden,
    compact: blocks(value?.compact),
    pins: strings(value?.pins).slice(0, 4),
    productCount: typeof count === 'number' && Number.isInteger(count) ? Math.min(8, Math.max(1, count)) : 8,
    disabledOccasions: strings(value?.disabledOccasions).filter(key => HOME_OCCASIONS.some(o => o.key === key)),
    benefits: benefits.map((item, index) => {
      const row = value?.benefits?.[index];
      return {
        title: typeof row?.title === 'string' ? row.title : item.title,
        text: typeof row?.text === 'string' ? row.text : item.text,
      };
    }),
    articleId: typeof value?.articleId === 'string' ? value.articleId : '',
    cutoff: typeof cutoff === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(cutoff) ? cutoff : '',
  };
}

export function compactHomePage(current: HomePageSettings): HomePageSettings {
  return {
    ...current,
    order: ['hero', 'benefits', 'products', 'occasions', 'categories', 'delivery', 'atelier', 'reviews', 'blog', 'closing'],
    hidden: ['blog', 'closing'],
    compact: ['benefits', 'occasions', 'products', 'delivery', 'atelier', 'reviews', 'blog'],
  };
}

export function moveItem<T>(items: T[], from: number, to: number) {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function homeSelection(products: Product[], categories: Category[], settings: HomePageSettings) {
  const available = products.filter(p => productLimit(p) > 0);
  const pinned = settings.pins.flatMap(id => available.filter(p => p.id === id));
  const others = available.filter(p => p.featured && !settings.pins.includes(p.id));
  const featured = [...pinned, ...others].slice(0, settings.productCount);
  const counts: Record<string, number> = {};
  const destinations = new Map<string, string>();
  for (const { key } of CATALOG_OCCASIONS) {
    const params = new URLSearchParams({ prilezitost: key });
    const filters = readFilters(undefined, params);
    counts[key] = available.filter(p => matchesFilters(p, filters, { categories })).length;
    if (counts[key]) destinations.set('occasion:' + key, '/catalog?' + params);
  }
  for (const category of categories) {
    const filters = readFilters(category.slug, new URLSearchParams());
    if (category.slug && available.some(p => matchesFilters(p, filters, { categories }))) {
      destinations.set('category:' + category.id, '/catalog/' + encodeURIComponent(category.slug));
    }
  }
  const occasions = HOME_OCCASIONS.filter(o => counts[o.key] && !settings.disabledOccasions.includes(o.key));
  return { featured, counts, occasions, destinations };
}

export function homeArticles<T extends { id: string }>(published: T[], settings: HomePageSettings): T[] {
  const size = settings.compact.includes('blog') ? 1 : 3;
  if (published.length < size) return [];
  const first = published.find(post => post.id === settings.articleId);
  return (first ? [first, ...published.filter(p => p !== first)] : published).slice(0, size);
}

export function sharedThreshold(zones: Pick<DeliveryZone, 'freeOver'>[]) {
  const threshold = zones[0]?.freeOver;
  return threshold && threshold > 0 && zones.every(zone => zone.freeOver === threshold) ? threshold : null;
}

export function deliveryLabel(zones: Pick<DeliveryZone, 'time'>[]) {
  const time = zones[0]?.time?.trim();
  return time && zones.every(zone => zone.time?.trim() === time) ? 'Doručení · ' + time : 'Doručení podle zóny';
}

function displayName(name: unknown): string {
  if (typeof name === 'string') return name;
  if (name && typeof name === 'object') {
    const value = name as Record<string, string>;
    return value.cs || value.en || Object.values(value)[0] || '';
  }
  return '';
}

export function atelierFlowers(items: Flower[]): AtelierFlower[] {
  return items.flatMap(item => {
    if ((item.itemType ?? 'flower') !== 'flower' || item.forCustomBouquet === false || item.inStock === false ||
      !item.imageUrl || !Number.isFinite(item.price) || item.price <= 0) return [];
    return [{
      id: item.id, name: displayName(item.name), price: item.price, imageUrl: item.imageUrl,
      colorHex: item.colorHex, color: item.color, stockQuantity: item.stockQuantity,
    }];
  });
}

export type HomeCounts = Record<'products' | 'occasions' | 'categories' | 'delivery' | 'atelier' | 'reviews' | 'blog', number>;

export function visibleBlocks(settings: HomePageSettings, counts: HomeCounts) {
  return settings.order.filter(key => {
    if (settings.hidden.includes(key)) return false;
    if (key === 'hero' || key === 'closing' || key === 'benefits') return true;
    return counts[key] > 0;
  });
}

export interface PublishedThemeCache {
  heroSettings?: HeroSettings;
  heroSection: string[];
  homePage?: HomePageSettings;
}

function isValidCachedHomePage(value: unknown): value is Partial<HomePageSettings> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const page = value as Record<string, unknown>;
  return Array.isArray(page.order)
    && page.order.length > 0
    && page.order.every(item => typeof item === 'string' && HOME_BLOCKS.includes(item as HomeBlock))
    && Array.isArray(page.hidden)
    && Array.isArray(page.compact)
    && Array.isArray(page.pins)
    && typeof page.productCount === 'number'
    && Array.isArray(page.benefits);
}

export function serializeThemeCache(
  settings: Pick<SiteSettings, 'heroSettings' | 'sectionImages' | 'homePage'>,
  options: { isPreview?: boolean; isFallback?: boolean } = {},
): string | null {
  if (options.isPreview || options.isFallback) return null;
  const payload: PublishedThemeCache = {
    ...(settings.heroSettings ? { heroSettings: settings.heroSettings } : {}),
    heroSection: Array.isArray(settings.sectionImages?.heroSection)
      ? settings.sectionImages.heroSection.filter((url): url is string => typeof url === 'string')
      : [],
    homePage: normalizeHomePage(settings.homePage),
  };
  return JSON.stringify(payload);
}

export function parseThemeCache(raw: string | null | undefined): PublishedThemeCache | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (!Array.isArray(record.heroSection) || !record.heroSection.every(item => typeof item === 'string')) {
    return null;
  }
  const heroSettings = record.heroSettings && typeof record.heroSettings === 'object' && !Array.isArray(record.heroSettings)
    ? (record.heroSettings as HeroSettings)
    : undefined;
  const homePage = isValidCachedHomePage(record.homePage) ? normalizeHomePage(record.homePage) : undefined;
  return { heroSettings, heroSection: record.heroSection, ...(homePage ? { homePage } : {}) };
}
