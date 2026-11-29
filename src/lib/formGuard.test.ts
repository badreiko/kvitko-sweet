// Тесты чистых хелперов netlify/functions/_lib/formGuard.cjs и honeypot.cjs.
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const formGuard: any = require('../../netlify/functions/_lib/formGuard.cjs');

describe('getClientIp', () => {
  it('prefers x-nf-client-connection-ip (trimmed, case-insensitive)', () => {
    expect(
      formGuard.getClientIp({
        headers: {
          'X-Nf-Client-Connection-Ip': '  203.0.113.10  ',
          'x-forwarded-for': '1.1.1.1, 2.2.2.2',
        },
      })
    ).toBe('203.0.113.10');
  });

  it('drops the client-ip fallback header', () => {
    expect(formGuard.getClientIp({ headers: { 'client-ip': '198.51.100.7' } })).toBe('unknown');
  });

  it('takes the right-most non-empty entry from x-forwarded-for', () => {
    expect(
      formGuard.getClientIp({
        headers: { 'x-forwarded-for': 'spoofed.ip, 10.0.0.1, 198.51.100.42' },
      })
    ).toBe('198.51.100.42');

    expect(
      formGuard.getClientIp({
        headers: { 'x-forwarded-for': '10.0.0.1, 198.51.100.9, ,   ' },
      })
    ).toBe('198.51.100.9');

    expect(formGuard.getClientIp({ headers: { 'x-forwarded-for': ' ,  ' } })).toBe('unknown');
  });

  it('returns unknown when headers are missing', () => {
    expect(formGuard.getClientIp({})).toBe('unknown');
    expect(formGuard.getClientIp({ headers: {} })).toBe('unknown');
  });
});

describe('isHoneypotTripped', () => {
  it('uses company_fax as HONEYPOT_FIELD and ignores website', () => {
    expect(formGuard.HONEYPOT_FIELD).toBe('company_fax');
    expect(formGuard.isHoneypotTripped({ website: 'https://bot.example' })).toBe(false);
  });

  it('returns false for non-objects and empty/falsy values', () => {
    for (const v of [null, undefined, 'str', 42, []]) {
      expect(formGuard.isHoneypotTripped(v)).toBe(false);
    }
    for (const val of [undefined, null, '', '   ', false, 0]) {
      expect(formGuard.isHoneypotTripped({ company_fax: val })).toBe(false);
    }
    expect(formGuard.isHoneypotTripped({})).toBe(false);
  });

  it('returns true for non-empty strings and truthy non-strings', () => {
    for (const val of ['bot', ' 123 ', 123, -1, true, {}, []]) {
      expect(formGuard.isHoneypotTripped({ company_fax: val })).toBe(true);
    }
  });
});

describe('in-memory checkRateLimit', () => {
  beforeEach(() => {
    formGuard.__resetRateLimit();
  });

  it('allows up to limit and then blocks with retryAfterSec >= 1', () => {
    expect(formGuard.checkRateLimit('contact-form', '1.2.3.4', { limit: 2, windowMs: 60_000 })).toEqual({
      limited: false,
      retryAfterSec: 0,
    });
    expect(formGuard.checkRateLimit('contact-form', '1.2.3.4', { limit: 2, windowMs: 60_000 })).toEqual({
      limited: false,
      retryAfterSec: 0,
    });
    const blocked = formGuard.checkRateLimit('contact-form', '1.2.3.4', { limit: 2, windowMs: 60_000 });
    expect(blocked.limited).toBe(true);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);

    // Different bucket or IP is not affected
    expect(formGuard.checkRateLimit('other-bucket', '1.2.3.4', { limit: 2, windowMs: 60_000 }).limited).toBe(false);
    expect(formGuard.checkRateLimit('contact-form', '5.6.7.8', { limit: 2, windowMs: 60_000 }).limited).toBe(false);
  });
});
