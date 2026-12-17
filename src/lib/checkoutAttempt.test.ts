import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

it('retains the same key in the tab across reloads until success or an explicit new order', async () => {
  const data = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  const generate = vi.fn(() => '550e8400-e29b-41d4-a716-446655440000');
  const first = await import('./checkoutAttempt');
  const key = first.checkoutAttempt('guest', generate);
  vi.resetModules();
  const reload = await import('./checkoutAttempt');
  expect(reload.checkoutAttempt('guest', generate)).toBe(key);
  expect(generate).toHaveBeenCalledTimes(1);
  expect(reload.checkoutAttempt('uid:user', () => 'different')).toBe('different');
  reload.finishCheckoutAttempt('guest');
  expect(reload.checkoutAttempt('guest', () => 'new')).toBe('new');
});

it('keeps retries stable even with blocked browser storage', async () => {
  vi.stubGlobal('sessionStorage', undefined);
  const { checkoutAttempt } = await import('./checkoutAttempt');
  expect(checkoutAttempt('guest', () => 'one')).toBe('one');
  expect(checkoutAttempt('guest', () => 'two')).toBe('one');
});
