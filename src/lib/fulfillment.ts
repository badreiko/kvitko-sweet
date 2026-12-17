import type { OpeningHours } from '@/firebase/services/settingsService';
import type { Store } from '@/firebase/services/storeService';

const cleanText = (value: unknown) => typeof value === 'string' ? value.trim() : '';

export function storeAddress(store?: Partial<Pick<Store, 'address' | 'city' | 'postalCode'>> | null) {
  const zip = cleanText(store?.postalCode).replace(/^(\d{3})(\d{2})$/, '$1 $2');
  return [cleanText(store?.address), [zip, cleanText(store?.city)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
}

const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const;
const names = ['Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota', 'Neděle'];
const shortNames = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

export function openingRows(days?: Store['openingHours'], fallback?: OpeningHours) {
  const values = [...weekdays.map(key => days?.[key] ?? fallback?.weekdays),
    days?.saturday ?? fallback?.saturday, days?.sunday ?? fallback?.sunday];
  const sameWeekdays = values.slice(0, 5).every(value => value === values[0]);
  return values.flatMap((hours, i) => {
    if (!hours || (i > 0 && i < 5 && sameWeekdays)) return [];
    return [{
      day: !i && sameWeekdays ? 'Pondělí – Pátek' : names[i],
      short: !i && sameWeekdays ? 'Po–Pá' : shortNames[i],
      hours: /^закрыто$/i.test(hours.trim()) ? 'Zavřeno' : hours,
    }];
  });
}

// A partner link opens a separate ordering flow. It never enables our courier checkout.
export function woltLink(value?: string) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['wolt.com', 'www.wolt.com'].includes(url.hostname)
      && !url.username && !url.password && !url.port && url.pathname.length > 1 ? url.href : '';
  } catch {
    return '';
  }
}

export function orderStatusLabel(status: string, deliveryType?: 'delivery' | 'pickup'): string {
  switch (status) {
    case 'delivered':
      return deliveryType === 'pickup' ? 'Vyzvednuto' : 'Doručeno';
    case 'ready':
      return 'Připraveno k vyzvednutí';
    case 'shipped':
      return 'Odesláno';
    case 'processing':
      return 'Zpracovává se';
    case 'cancelled':
      return 'Zrušeno';
    default:
      return 'Čeká na zpracování';
  }
}
