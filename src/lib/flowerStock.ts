import { ItemType } from '@/firebase/services/bouquetFlowerService';
import type { Flower } from '@/firebase/services/flowerService';

export interface FlowerStockState {
  inStock: boolean;
  /** True only when the admin explicitly enables "Не отслеживать количество". */
  unlimited: boolean;
  /** Raw numeric input string while tracked. */
  quantityInput: string;
  /** Last known positive integer quantity, restored when toggling inStock off -> on. */
  lastTrackedQuantity: number | null;
}

export type ResolvedFlowerStock =
  | { ok: true; inStock: boolean; stockQuantity: number }
  | { ok: false; error: string };

export const STOCK_REQUIRED_ERROR =
  'Укажите количество (минимум 1) или включите «Не отслеживать количество»';

function parsePositiveInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value >= 1 ? value : null;
}

export function initialNewFlowerStock(): FlowerStockState {
  return {
    inStock: true,
    unlimited: false,
    quantityInput: '',
    lastTrackedQuantity: null,
  };
}

export function stockStateFromFlower(
  flower: Pick<Flower, 'inStock' | 'stockQuantity'>,
): FlowerStockState {
  const qty = Number.isInteger(flower.stockQuantity) && flower.stockQuantity > 0
    ? flower.stockQuantity
    : null;
  if (flower.inStock) {
    if (qty === null) {
      return {
        inStock: true,
        unlimited: true,
        quantityInput: '',
        lastTrackedQuantity: null,
      };
    }
    return {
      inStock: true,
      unlimited: false,
      quantityInput: String(qty),
      lastTrackedQuantity: qty,
    };
  }
  return {
    inStock: false,
    unlimited: false,
    quantityInput: qty !== null ? String(qty) : '',
    lastTrackedQuantity: qty,
  };
}

export function toggleFlowerInStock(
  state: FlowerStockState,
  nextInStock: boolean,
): FlowerStockState {
  const remembered = parsePositiveInt(state.quantityInput) ?? state.lastTrackedQuantity;
  if (!nextInStock) {
    return {
      inStock: false,
      unlimited: false,
      quantityInput: state.quantityInput,
      lastTrackedQuantity: remembered,
    };
  }
  return {
    inStock: true,
    unlimited: false,
    quantityInput: remembered !== null ? String(remembered) : '',
    lastTrackedQuantity: remembered,
  };
}

export function toggleFlowerUnlimited(
  state: FlowerStockState,
  unlimited: boolean,
): FlowerStockState {
  const remembered = parsePositiveInt(state.quantityInput) ?? state.lastTrackedQuantity;
  if (unlimited) {
    return {
      ...state,
      unlimited: true,
      lastTrackedQuantity: remembered,
    };
  }
  return {
    ...state,
    unlimited: false,
    quantityInput: remembered !== null ? String(remembered) : '',
    lastTrackedQuantity: remembered,
  };
}

export function setFlowerQuantityInput(
  state: FlowerStockState,
  quantityInput: string,
): FlowerStockState {
  const parsed = parsePositiveInt(quantityInput);
  return {
    ...state,
    quantityInput,
    lastTrackedQuantity: parsed ?? state.lastTrackedQuantity,
  };
}

export function resolveFlowerStockForSave(state: FlowerStockState): ResolvedFlowerStock {
  if (!state.inStock) {
    return { ok: true, inStock: false, stockQuantity: 0 };
  }
  if (state.unlimited) {
    return { ok: true, inStock: true, stockQuantity: 0 };
  }
  const qty = parsePositiveInt(state.quantityInput);
  if (qty === null) {
    return { ok: false, error: STOCK_REQUIRED_ERROR };
  }
  return { ok: true, inStock: true, stockQuantity: qty };
}

export function formatFlowerStock(
  flower: Pick<Flower, 'inStock' | 'stockQuantity'>,
): string {
  if (flower.inStock && (flower.stockQuantity ?? 0) === 0) {
    return 'Без ограничений';
  }
  return String(flower.stockQuantity ?? 0);
}

export function isFlowerForCustomBouquet(
  flower: Pick<Flower, 'forCustomBouquet'>,
): boolean {
  return flower.forCustomBouquet !== false;
}

export type FlowerFilter = 'all' | 'flower' | 'wrapping' | 'addition' | 'outOfStock' | 'hiddenFromBuilder';

export const FLOWER_FILTER_OPTIONS: { value: FlowerFilter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'flower', label: 'Цветы' },
  { value: 'wrapping', label: 'Упаковка' },
  { value: 'addition', label: 'Дополнения' },
  { value: 'outOfStock', label: 'Нет в наличии' },
  { value: 'hiddenFromBuilder', label: 'Не в конструкторе' },
];

export function filterFlowers<T extends Pick<Flower, 'name' | 'latinName' | 'color' | 'description' | 'itemType' | 'inStock' | 'forCustomBouquet'>>(
  flowers: readonly T[],
  searchTerm: string,
  filter: FlowerFilter,
): T[] {
  const searchLower = searchTerm.trim().toLowerCase();
  return flowers.filter(flower => {
    if (filter === 'flower' && (flower.itemType ?? ItemType.FLOWER) !== ItemType.FLOWER) return false;
    if (filter === 'wrapping' && flower.itemType !== ItemType.WRAPPING) return false;
    if (filter === 'addition' && flower.itemType !== ItemType.ADDITION) return false;
    if (filter === 'outOfStock' && flower.inStock) return false;
    if (filter === 'hiddenFromBuilder' && isFlowerForCustomBouquet(flower)) return false;

    if (!searchLower) return true;
    const nameMatches =
      Boolean(flower.name.cs && flower.name.cs.toLowerCase().includes(searchLower)) ||
      Boolean(flower.name.uk && flower.name.uk.toLowerCase().includes(searchLower)) ||
      Boolean(flower.name.en && flower.name.en.toLowerCase().includes(searchLower)) ||
      Boolean(flower.name.ru && flower.name.ru.toLowerCase().includes(searchLower));

    return (
      nameMatches ||
      Boolean(flower.latinName && flower.latinName.toLowerCase().includes(searchLower)) ||
      flower.color.toLowerCase().includes(searchLower) ||
      Boolean(flower.description && flower.description.toLowerCase().includes(searchLower))
    );
  });
}
