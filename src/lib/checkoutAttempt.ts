// Keep only a random key in this tab, never the customer's form or cart.
const memory = new Map<string, string>();

export function checkoutAttempt(scope: string, generate: () => string): string {
  const name = 'kvitko:checkout:' + scope;
  const active = memory.get(name);
  if (active) return active;
  let saved: string | null = null;
  try {
    saved = sessionStorage.getItem(name);
  } catch { /* Storage is optional. */ }
  const key = saved && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(saved) ? saved : generate();
  memory.set(name, key);
  try {
    sessionStorage.setItem(name, key);
  } catch { /* The in-memory key still protects retries. */ }
  return key;
}

export function finishCheckoutAttempt(scope: string) {
  const name = 'kvitko:checkout:' + scope;
  memory.delete(name);
  try {
    sessionStorage.removeItem(name);
  } catch { /* Storage is optional. */ }
}
