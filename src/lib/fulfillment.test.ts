import { describe, it, expect } from 'vitest';
import { openingRows, orderStatusLabel, storeAddress, woltLink } from './fulfillment';

describe('storefront pickup information', () => {
  const hours = {
    monday: '09:00 - 18:00', tuesday: '09:00 - 18:00', wednesday: '09:00 - 18:00',
    thursday: '09:00 - 18:00', friday: '09:00 - 18:00', saturday: '10:00 - 14:00', sunday: 'Zavřeno',
  };
  it('uses the single shop schedule and handles different weekdays', () => {
    const rows = openingRows(hours, { weekdays: 'other', saturday: 'other', sunday: 'other' });
    expect(rows.map(row => row.hours)).toEqual(['09:00 - 18:00', '10:00 - 14:00', 'Zavřeno']);
    expect(openingRows({ ...hours, friday: 'Zavřeno' })).toHaveLength(7);
  });
  it('formats the pickup address and handles missing or non-string fields safely', () => {
    expect(storeAddress({ address: 'Táborská 750/20 ', postalCode: '14000', city: 'Praha 4-Nusle' }))
      .toBe('Táborská 750/20, 140 00 Praha 4-Nusle');
    expect(storeAddress({ address: 'Táborská 750/20' })).toBe('Táborská 750/20');
    expect(storeAddress({ city: 'Praha 4', postalCode: '14000' })).toBe('140 00 Praha 4');
    expect(storeAddress({
      address: null as unknown as string,
      city: undefined as unknown as string,
      postalCode: 14000 as unknown as string,
    })).toBe('');
    expect(storeAddress(null)).toBe('');
    expect(storeAddress(undefined)).toBe('');
  });
  it('only links to a Wolt page when configured', () => {
    expect(woltLink()).toBe('');
    expect(woltLink('https://wolt.com.example.com/shop')).toBe('');
    expect(woltLink('https://wolt.com/cs/cze/prague/venue/shop')).toBe('https://wolt.com/cs/cze/prague/venue/shop');
  });
  it('labels delivered pickup orders as Vyzvednuto and delivery orders as Doručeno', () => {
    expect(orderStatusLabel('delivered', 'pickup')).toBe('Vyzvednuto');
    expect(orderStatusLabel('delivered', 'delivery')).toBe('Doručeno');
    expect(orderStatusLabel('delivered')).toBe('Doručeno');
    expect(orderStatusLabel('ready', 'pickup')).toBe('Připraveno k vyzvednutí');
    expect(orderStatusLabel('pending')).toBe('Čeká na zpracování');
  });
});
