import { describe, expect, it } from 'vitest';
import { ItemType } from '@/firebase/services/bouquetFlowerService';
import { isBouquetBuilderElement } from '@/hooks/useBouquetBuilder';
import {
  filterFlowers,
  FLOWER_FILTER_OPTIONS,
  formatFlowerStock,
  initialNewFlowerStock,
  isFlowerForCustomBouquet,
  resolveFlowerStockForSave,
  setFlowerQuantityInput,
  STOCK_REQUIRED_ERROR,
  stockStateFromFlower,
  toggleFlowerInStock,
  toggleFlowerUnlimited,
} from './flowerStock';

describe('flowerStock state transitions and validation', () => {
  it('starts a new flower with tracking on and requires quantity >= 1 unless unlimited is chosen', () => {
    const state = initialNewFlowerStock();
    expect(state).toMatchObject({ inStock: true, unlimited: false, quantityInput: '' });
    expect(resolveFlowerStockForSave(state)).toEqual({ ok: false, error: STOCK_REQUIRED_ERROR });

    const withZero = setFlowerQuantityInput(state, '0');
    expect(resolveFlowerStockForSave(withZero)).toEqual({ ok: false, error: STOCK_REQUIRED_ERROR });

    const withValid = setFlowerQuantityInput(state, '12');
    expect(resolveFlowerStockForSave(withValid)).toEqual({ ok: true, inStock: true, stockQuantity: 12 });

    const unlimited = toggleFlowerUnlimited(state, true);
    expect(resolveFlowerStockForSave(unlimited)).toEqual({ ok: true, inStock: true, stockQuantity: 0 });
  });

  it('restores the previous tracked quantity when toggling availability off and back on', () => {
    const initial = stockStateFromFlower({ inStock: true, stockQuantity: 15 });
    expect(initial).toMatchObject({ inStock: true, unlimited: false, quantityInput: '15', lastTrackedQuantity: 15 });

    const off = toggleFlowerInStock(initial, false);
    expect(off.inStock).toBe(false);
    expect(resolveFlowerStockForSave(off)).toEqual({ ok: true, inStock: false, stockQuantity: 0 });

    const backOn = toggleFlowerInStock(off, true);
    expect(backOn).toMatchObject({ inStock: true, unlimited: false, quantityInput: '15' });
    expect(resolveFlowerStockForSave(backOn)).toEqual({ ok: true, inStock: true, stockQuantity: 15 });
  });

  it('never silently turns an out-of-stock flower into unlimited when switched back in stock', () => {
    const outOfStock = stockStateFromFlower({ inStock: false, stockQuantity: 0 });
    expect(outOfStock).toMatchObject({ inStock: false, unlimited: false, quantityInput: '' });

    const turnedOn = toggleFlowerInStock(outOfStock, true);
    expect(turnedOn).toMatchObject({ inStock: true, unlimited: false, quantityInput: '' });
    expect(resolveFlowerStockForSave(turnedOn)).toEqual({ ok: false, error: STOCK_REQUIRED_ERROR });
  });

  it('recognizes existing unlimited flowers in edit mode and requires explicit re-enabling after toggling off', () => {
    const existingUnlimited = stockStateFromFlower({ inStock: true, stockQuantity: 0 });
    expect(existingUnlimited).toMatchObject({ inStock: true, unlimited: true });
    expect(resolveFlowerStockForSave(existingUnlimited)).toEqual({ ok: true, inStock: true, stockQuantity: 0 });

    const offThenOn = toggleFlowerInStock(toggleFlowerInStock(existingUnlimited, false), true);
    expect(offThenOn.unlimited).toBe(false);
    expect(resolveFlowerStockForSave(offThenOn)).toEqual({ ok: false, error: STOCK_REQUIRED_ERROR });
  });

  it('restores remembered quantity when turning unlimited off again', () => {
    let state = stockStateFromFlower({ inStock: true, stockQuantity: 7 });
    state = toggleFlowerUnlimited(state, true);
    expect(resolveFlowerStockForSave(state)).toEqual({ ok: true, inStock: true, stockQuantity: 0 });
    state = toggleFlowerUnlimited(state, false);
    expect(state.quantityInput).toBe('7');
    expect(resolveFlowerStockForSave(state)).toEqual({ ok: true, inStock: true, stockQuantity: 7 });
  });

  it('formats table stock display as unlimited only when inStock and stockQuantity is 0', () => {
    expect(formatFlowerStock({ inStock: true, stockQuantity: 0 })).toBe('Без ограничений');
    expect(formatFlowerStock({ inStock: true, stockQuantity: 8 })).toBe('8');
    expect(formatFlowerStock({ inStock: false, stockQuantity: 0 })).toBe('0');
  });
});

describe('filterFlowers', () => {
  const items = [
    { id: '1', name: { cs: 'Růže', ru: 'Роза' }, color: 'Červená', itemType: ItemType.FLOWER, inStock: true, forCustomBouquet: true },
    { id: '2', name: { cs: 'Kraftový papír' }, color: 'Hnědá', itemType: ItemType.WRAPPING, inStock: true },
    { id: '3', name: { cs: 'Přáníčko' }, color: 'Bílá', itemType: ItemType.ADDITION, inStock: false, forCustomBouquet: false },
    { id: '4', name: { cs: 'Tulipán' }, color: 'Žlutá', inStock: false },
    { id: '5', name: { cs: 'Monstera v květináči', ru: 'Монстера' }, color: 'Zelená', itemType: ItemType.FLOWER, inStock: true, forCustomBouquet: false },
  ];

  it('treats missing forCustomBouquet as true and false as hidden from builder', () => {
    expect(isFlowerForCustomBouquet({})).toBe(true);
    expect(isFlowerForCustomBouquet({ forCustomBouquet: true })).toBe(true);
    expect(isFlowerForCustomBouquet({ forCustomBouquet: false })).toBe(false);
    expect(FLOWER_FILTER_OPTIONS.some(o => o.value === 'hiddenFromBuilder' && o.label === 'Не в конструкторе')).toBe(true);
  });

  it('filters by category, stock status and builder visibility', () => {
    expect(filterFlowers(items, '', 'all').map(i => i.id)).toEqual(['1', '2', '3', '4', '5']);
    expect(filterFlowers(items, '', 'flower').map(i => i.id)).toEqual(['1', '4', '5']);
    expect(filterFlowers(items, '', 'wrapping').map(i => i.id)).toEqual(['2']);
    expect(filterFlowers(items, '', 'addition').map(i => i.id)).toEqual(['3']);
    expect(filterFlowers(items, '', 'outOfStock').map(i => i.id)).toEqual(['3', '4']);
    expect(filterFlowers(items, '', 'hiddenFromBuilder').map(i => i.id)).toEqual(['3', '5']);
  });

  it('combines filter with search term across languages and color', () => {
    expect(filterFlowers(items, 'роза', 'flower').map(i => i.id)).toEqual(['1']);
    expect(filterFlowers(items, 'роза', 'outOfStock')).toEqual([]);
    expect(filterFlowers(items, 'bílá', 'outOfStock').map(i => i.id)).toEqual(['3']);
    expect(filterFlowers(items, '  papír ', 'wrapping').map(i => i.id)).toEqual(['2']);
    expect(filterFlowers(items, 'монстера', 'hiddenFromBuilder').map(i => i.id)).toEqual(['5']);
  });

  it('excludes items with forCustomBouquet === false from the bouquet builder catalog while keeping missing/true', () => {
    expect(isBouquetBuilderElement({ forCustomBouquet: false, inStock: true, price: 80 })).toBe(false);
    expect(isBouquetBuilderElement({ forCustomBouquet: true, inStock: true, price: 80 })).toBe(true);
    expect(isBouquetBuilderElement({ inStock: true, price: 80 })).toBe(true);
    expect(isBouquetBuilderElement({ forCustomBouquet: true, inStock: false, price: 80 })).toBe(false);
    expect(isBouquetBuilderElement({ forCustomBouquet: true, inStock: true, price: -1 })).toBe(false);
  });
});
