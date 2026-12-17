import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { resolveCheckoutSelection, buildOrderRequest, canReachCheckoutStep, type CheckoutForm, type CheckoutOptions } from '@/lib/checkout';
import { bouquetTotal, itemsSubtotal, lineTotal, orderTotals } from '@/lib/pricing.mjs';
import { CustomerStep } from './CustomerStep';
import { DeliveryStep } from './DeliveryStep';
import { PaymentStep } from './PaymentStep';
import { OrderSummary } from './OrderSummary';
import { BouquetSummary } from '@/components/bouquet/BouquetSummary';
import { WrappingStep } from '@/components/bouquet/WrappingStep';
import { ItemType } from '@/firebase/services/bouquetFlowerService';
import { asBouquetOption } from '@/lib/bouquetBuilder';

const form: CheckoutForm = {
  customerInfo: {
    firstName: 'Jan', lastName: 'Novák', email: 'jan@example.com', phone: '+420123456789',
    street: 'Květinová 1', city: 'Praha', postalCode: '11000', note: '',
  },
  deliveryType: 'delivery', selectedZone: 'z', selectedStore: 's', selectedPayment: 'cash',
  companyFax: '', termsAccepted: true,
};
const zone = {
  id: 'z', name: 'Praha 1', price: 99, freeOver: 1500, time: '2 h', order: 1, isActive: true, type: 'prague' as const,
};
const options: CheckoutOptions = {
  deliveryZones: [zone],
  paymentMethods: [{ id: 'cash', name: 'Hotově', icon: 'banknote', description: '', isActive: true, order: 1 }],
  stores: [{
    id: 's', name: 'Prodejna', address: 'Ulice 1', city: 'Praha', postalCode: '11000', phone: '',
    openingHours: { monday: '', tuesday: '', wednesday: '', thursday: '', friday: '', saturday: '', sunday: '' },
    isActive: true, order: 1, createdAt: new Date(),
  }],
};
const fields = { form, updateForm: vi.fn(), handleInputChange: vi.fn() };

describe('checkout steps', () => {
  it('requires valid preceding steps and a listed payment method', () => {
    const emptyContact = { ...form, customerInfo: { ...form.customerInfo, email: ' ' } };
    expect(canReachCheckoutStep(2, emptyContact, options)).toBe(false);
    expect(canReachCheckoutStep(3, { ...form, selectedZone: 'unknown' }, options)).toBe(false);
    expect(canReachCheckoutStep(4, { ...form, selectedPayment: 'unknown' }, options)).toBe(false);
    expect(canReachCheckoutStep(4, form, options)).toBe(true);
    expect(renderToStaticMarkup(<CustomerStep {...fields} />)).toContain('jan@example.com');
    expect(renderToStaticMarkup(<PaymentStep {...fields} paymentMethods={options.paymentMethods} />)).toContain('Hotově');
  });

  it('does not require or submit a street for pickup', () => {
    const emptyAddress = { ...form, customerInfo: { ...form.customerInfo, street: '' } };
    const pickup = { ...emptyAddress, deliveryType: 'pickup' as const };
    expect(canReachCheckoutStep(3, emptyAddress, options)).toBe(false);
    expect(canReachCheckoutStep(3, pickup, options)).toBe(true);
    expect(canReachCheckoutStep(3, { ...pickup, selectedStore: '' }, options)).toBe(false);
    expect(buildOrderRequest(pickup, [], 0, 'key').delivery).toEqual({ type: 'pickup', storeId: 's' });
    const html = renderToStaticMarkup(<DeliveryStep {...fields} {...options} form={pickup} subtotal={100} />);
    expect(html).toContain('Prodejna');
    expect(html).not.toContain('name="street"');
  });

  it('automatically selects the only store, removes the zone and does not ask for a delivery address', () => {
    const pickupOptions = { ...options, deliveryZones: [] };
    const pickup = resolveCheckoutSelection({ ...form, selectedStore: '' }, pickupOptions);
    expect(pickup).toMatchObject({ deliveryType: 'pickup', selectedStore: 's', selectedZone: '' });
    expect(canReachCheckoutStep(4, pickup, pickupOptions)).toBe(true);
    const html = renderToStaticMarkup(<DeliveryStep {...fields} {...pickupOptions} form={pickup} subtotal={100} />);
    expect(html).toContain('Ulice 1, 110 00 Praha');
    expect(html).not.toMatch(/kurýrem|name="street"|Zóny pro doručení/);
    expect(resolveCheckoutSelection(form, options).deliveryType).toBe('delivery');
    expect(canReachCheckoutStep(4, pickup, { ...pickupOptions, stores: [] })).toBe(false);
  });

  it.each([[499.99, 99, 1598.97], [500, 0, 1500]])('shows the same delivery fee and total at %s Kč each', (price, fee, total) => {
    const cart = [{ id: 'x', name: 'Kytice', imageUrl: '/x.webp', quantity: 3, price }];
    const totals = orderTotals(cart, 'delivery', zone);
    expect(totals.deliveryFee).toBe(fee);
    expect(totals.totalPrice).toBe(total);
    const delivery = renderToStaticMarkup(<DeliveryStep {...fields} {...options} subtotal={totals.subtotal} />);
    const summary = renderToStaticMarkup(<OrderSummary cart={cart} totals={totals} deliverySelected />);
    for (const html of [delivery, summary]) expect(html).toContain(fee ? '99 Kč' : 'Zdarma');
    expect(summary).toContain(`${total} Kč`);
  });
});

it('rounds a bouquet before multiplying and shows Bez balení only when flowers are selected', () => {
  const selection = {
    flowers: [{ id: 'r', name: 'Růže', quantity: 3, price: 0.1 }], additionalItems: [], message: 'Děkuji!',
  };
  const totalPrice = bouquetTotal(selection);
  expect(lineTotal(selection.flowers[0])).toBe(0.3);
  expect(totalPrice).toBe(0.3);
  expect(itemsSubtotal([{ price: totalPrice, quantity: 3 }])).toBe(0.9);
  const html = renderToStaticMarkup(<BouquetSummary selection={selection} totalPrice={totalPrice} saving={false} onAdd={vi.fn()} />);
  expect(html).toContain('Růže');
  expect(html).toContain('0.3 Kč');
  expect(html).toContain('Děkuji!');
  expect(html).toContain('Balení');
  expect(html).toContain('Bez balení');
  expect(html).toContain('0 Kč');

  const emptyHtml = renderToStaticMarkup(
    <BouquetSummary selection={{ flowers: [], additionalItems: [], message: '' }} totalPrice={0} saving={false} onAdd={vi.fn()} />,
  );
  expect(emptyHtml).not.toContain('Balení');
  expect(emptyHtml).not.toContain('Bez balení');
});

describe('WrappingStep', () => {
  const paper = asBouquetOption({
    id: 'w1', itemType: ItemType.WRAPPING, name: { cs: 'Kraftový papír' }, price: 60,
    stockQuantity: 5, imageUrl: '/paper.webp', type: '', color: '', createdAt: new Date(), forCustomBouquet: true,
  });

  const radioTags = (html: string) => html.match(/<input type="radio"[^>]*>/g) ?? [];

  it('offers Bez balení selected by default even when no catalogue wrappings exist', () => {
    const onChange = vi.fn();
    const html = renderToStaticMarkup(
      <WrappingStep loading={false} options={[]} wrapping={undefined} onChange={onChange} />,
    );
    expect(html).toContain('Bez balení');
    expect(html).toContain('0 Kč');
    const [bareRadio] = radioTags(html);
    expect(bareRadio).toContain('name="wrapping"');
    expect(bareRadio).toContain('value=""');
    expect(bareRadio).toContain('checked=""');
    expect(html).not.toContain('Aktuálně nemáme k dispozici žádné možnosti balení.');
  });

  it('keeps only the spinner while loading, places Bez balení first, and clears selection on change', () => {
    const loadingHtml = renderToStaticMarkup(
      <WrappingStep loading={true} options={[paper]} wrapping={undefined} onChange={vi.fn()} />,
    );
    expect(loadingHtml).toContain('Načítání stylů balení...');
    expect(loadingHtml).not.toContain('Bez balení');

    const defaultHtml = renderToStaticMarkup(
      <WrappingStep loading={false} options={[paper]} wrapping={undefined} onChange={vi.fn()} />,
    );
    expect(defaultHtml.indexOf('Bez balení')).toBeGreaterThan(-1);
    expect(defaultHtml.indexOf('Bez balení')).toBeLessThan(defaultHtml.indexOf('Kraftový papír'));
    const [defaultBare, defaultPaper] = radioTags(defaultHtml);
    expect(defaultBare).toContain('value=""');
    expect(defaultBare).toContain('checked=""');
    expect(defaultPaper).toContain('value="w1"');
    expect(defaultPaper).not.toContain('checked=');

    const onChange = vi.fn();
    const selectedHtml = renderToStaticMarkup(
      <WrappingStep loading={false} options={[paper]} wrapping={paper} onChange={onChange} />,
    );
    const [selectedBare, selectedPaper] = radioTags(selectedHtml);
    expect(selectedBare).toContain('value=""');
    expect(selectedBare).not.toContain('checked=');
    expect(selectedPaper).toContain('value="w1"');
    expect(selectedPaper).toContain('checked=""');

    // Selecting "Bez balení" calls onChange(undefined) to clear the chosen wrapping
    const findInputs = (node: unknown): Array<{ props: { value?: string; onChange?: () => void } }> => {
      if (!node || typeof node !== 'object') return [];
      if (Array.isArray(node)) return node.flatMap(findInputs);
      const el = node as { type?: unknown; props?: { children?: unknown; type?: string; value?: string; onChange?: () => void } };
      const own = el.type === 'input' && el.props?.type === 'radio' ? [{ props: el.props }] : [];
      return [...own, ...findInputs(el.props?.children)];
    };
    const [bareInput, paperInput] = findInputs(WrappingStep({ loading: false, options: [paper], wrapping: paper, onChange }));
    bareInput.props.onChange?.();
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    paperInput.props.onChange?.();
    expect(onChange).toHaveBeenLastCalledWith(paper);
  });
});
