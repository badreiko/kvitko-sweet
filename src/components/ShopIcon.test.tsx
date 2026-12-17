import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PaymentIcon } from './ShopIcon';

it.each([
  ['credit-card', 'card-online'],
  ['banknote', 'cash-on-delivery'],
  ['map-pin', 'cash-on-delivery'],
  ['landmark', 'bank-transfer'],
  ['package-check', 'bank-transfer'],
  ['unknown', 'card-online'],
])('renders the payment illustration for %s without repeating its label', (code, illustration) => {
  const html = renderToStaticMarkup(<PaymentIcon code={code} className="size-9" />);
  expect(html).toContain(`payment-${illustration}.webp`);
  expect(html).toContain('alt=""');
  expect(html).toContain('aria-hidden="true"');
});
