// @ts-check
// Pure CZK calculations shared by Vite and the Netlify order function.
// The server supplies its own catalog prices and validated quantities.
/** @typedef {{ price: number, quantity: number }} Line */
/** @typedef {{ price: number, freeOver?: number }} Zone */
/** @typedef {'pickup' | 'delivery'} DeliveryType */

/** @param {number} amount */
export function roundMoney(amount) {
  return Math.round(amount * 100) / 100;
}

/** @param {unknown} value */
export function toMoney(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** discountPrice is the crossed-out original price. @param {{ price: number }} product */
export function effectivePrice(product) {
  return product.price;
}

/** @param {Line} line */
export function lineTotal(line) {
  return itemsSubtotal([line]);
}

/** @param {readonly Line[]} lines */
export function itemsSubtotal(lines) {
  // Keep the original server rule: round once after adding all positions.
  return roundMoney(lines.reduce((sum, line) => sum + line.price * line.quantity, 0));
}

/** @param {{ flowers: readonly Line[], wrapping?: { price: number }, additionalItems?: readonly Line[] }} bouquet */
export function bouquetTotal({ flowers, wrapping, additionalItems = [] }) {
  const lines = [...flowers];
  if (wrapping) lines.push({ price: wrapping.price, quantity: 1 });
  return itemsSubtotal([...lines, ...additionalItems]);
}

/**
 * @param {DeliveryType} type
 * @param {Zone | null | undefined} zone
 * @param {number} subtotal
 */
export function computeDeliveryFee(type, zone, subtotal) {
  if (type === 'pickup' || !zone || (zone.freeOver && subtotal >= zone.freeOver)) return 0;
  return toMoney(zone.price) ?? 0;
}

/**
 * @param {readonly Line[]} lines
 * @param {DeliveryType} type
 * @param {Zone | null | undefined} zone
 */
export function orderTotals(lines, type, zone) {
  const subtotal = itemsSubtotal(lines);
  const deliveryFee = computeDeliveryFee(type, zone, subtotal);
  return { subtotal, deliveryFee, totalPrice: roundMoney(subtotal + deliveryFee) };
}
