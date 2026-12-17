import type { FlowerForBouquet } from '@/firebase/services/bouquetFlowerService';
import { decodeStems } from './bouquetAtelier';
import { MAX_ITEM_QUANTITY } from './cartUtils';
import { bouquetTotal } from './pricing.mjs';

export type BouquetOption = Omit<FlowerForBouquet, 'name'> & { name: string; maxQuantity: number };
export type BouquetLine = Pick<BouquetOption, 'id' | 'name' | 'price' | 'imageUrl'> & { quantity: number };

// Persist only the order details. Images and inventory belong to the catalog.
export interface BouquetData {
  flowers: Omit<BouquetLine, 'imageUrl'>[];
  wrapping?: Pick<BouquetOption, 'id' | 'name' | 'price'>;
  additionalItems?: Omit<BouquetLine, 'imageUrl'>[];
  message?: string;
}

export function asBouquetOption(element: FlowerForBouquet): BouquetOption {
  const { name, stockQuantity } = element;
  // Available components with stockQuantity 0 are untracked in the flowers collection.
  const limit = typeof stockQuantity === 'number' && stockQuantity > 0 ? stockQuantity : MAX_ITEM_QUANTITY;
  return {
    ...element,
    name: typeof name === 'string' ? name : name?.cs || name?.en || name?.uk || name?.ru || '',
    maxQuantity: Math.min(MAX_ITEM_QUANTITY, limit),
  };
}

export function selectQuantity(lines: BouquetLine[], option: BouquetOption, amount: number): BouquetLine[] {
  const { id, name, price, imageUrl, maxQuantity } = option;
  const quantity = Math.min(amount, maxQuantity);
  if (quantity <= 0) return lines.filter(line => line.id !== id);
  const updated = { id, name, price, imageUrl, quantity };
  return lines.some(line => line.id === id)
    ? lines.map(line => line.id === id ? updated : line)
    : [...lines, updated];
}

export function presetFlowers(value: string | null, flowers: BouquetOption[]) {
  const available = new Map(flowers.map(flower => [flower.id, flower]));
  let lines: BouquetLine[] = [];
  for (const { id, quantity } of decodeStems(value)) {
    const flower = available.get(id);
    if (flower) lines = selectQuantity(lines, flower, quantity);
  }
  return lines;
}

export interface BouquetSelection {
  flowers: BouquetLine[];
  wrapping?: BouquetOption;
  additionalItems: BouquetLine[];
  message: string;
}

function savedLine({ id, name, price, quantity }: BouquetLine) {
  return { id, name, price, quantity };
}

export function canReachBouquetStep(flowersCount: number, step: number): boolean {
  return step === 1 || flowersCount > 0;
}

export function bouquetAddProblem(draft: { data: Pick<BouquetData, 'flowers'> }): string | null {
  return draft.data.flowers.length ? null : 'Nejprve vyberte květiny do kytice';
}

export function bouquetDraft(selection: BouquetSelection) {
  const { flowers, wrapping, additionalItems, message } = selection;
  return {
    totalPrice: bouquetTotal(selection),
    imageUrl: flowers.find(line => line.imageUrl)?.imageUrl || wrapping?.imageUrl,
    data: {
      flowers: flowers.map(savedLine),
      wrapping: wrapping && { id: wrapping.id, name: wrapping.name, price: wrapping.price },
      additionalItems: additionalItems.map(savedLine),
      message,
    } satisfies BouquetData,
  };
}
