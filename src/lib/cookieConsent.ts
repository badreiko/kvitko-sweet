type Consent = 'accepted' | 'declined';
const key = 'cookieConsent';
const listeners = new Set<() => void>();
let fallback: Consent | undefined;

export function getCookieConsent(): Consent | null {
  if (fallback) return fallback;
  try {
    const value = localStorage.getItem(key);
    return value === 'accepted' || value === 'declined' ? value : null;
  } catch {
    return null;
  }
}

export function setCookieConsent(value: Consent) {
  try {
    localStorage.setItem(key, value);
    fallback = undefined;
  } catch {
    fallback = value;
  }
  listeners.forEach(listener => listener());
}

export function subscribeToConsent(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      fallback = undefined;
      listeners.forEach(listener => listener());
    }
  });
}
