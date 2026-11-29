// Тесты чистых хелперов rateLimit (netlify/functions/_lib/rateLimit.cjs).
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rateLimit: any = require('../../netlify/functions/_lib/rateLimit.cjs');

describe('evaluateRateLimit', () => {
  it('starts a fresh window when state is null or expired', () => {
    const t0 = 1_000_000;
    expect(rateLimit.evaluateRateLimit(null, t0, 3, 60_000)).toEqual({
      allowed: true,
      next: { count: 1, windowStart: t0 },
    });
    expect(rateLimit.evaluateRateLimit({ count: 3, windowStart: t0 }, t0 + 60_000, 3, 60_000)).toEqual({
      allowed: true,
      next: { count: 1, windowStart: t0 + 60_000 },
    });
  });

  it('increments within window and blocks once max is reached', () => {
    const t0 = 5_000_000;
    const r1 = rateLimit.evaluateRateLimit({ count: 1, windowStart: t0 }, t0 + 1000, 2, 60_000);
    expect(r1).toEqual({ allowed: true, next: { count: 2, windowStart: t0 } });

    const r2 = rateLimit.evaluateRateLimit(r1.next, t0 + 2000, 2, 60_000);
    expect(r2).toEqual({ allowed: false, next: { count: 2, windowStart: t0 } });
  });

  it('resets when state has future windowStart or invalid types', () => {
    const now = 2_000_000;
    expect(rateLimit.evaluateRateLimit({ count: 5, windowStart: now + 5000 }, now, 5, 60_000)).toEqual({
      allowed: true,
      next: { count: 1, windowStart: now },
    });
    expect(rateLimit.evaluateRateLimit({ count: 'bad', windowStart: now }, now, 5, 60_000)).toEqual({
      allowed: true,
      next: { count: 1, windowStart: now },
    });
  });
});

describe('hashClientKey', () => {
  it('returns deterministic 40-char hex hash hiding the raw key', () => {
    const h1 = rateLimit.hashClientKey('203.0.113.5', 'my-salt');
    const h2 = rateLimit.hashClientKey('203.0.113.5', 'my-salt');
    const h3 = rateLimit.hashClientKey('203.0.113.5', 'other-salt');
    const h4 = rateLimit.hashClientKey('203.0.113.6', 'my-salt');
    expect(h1).toMatch(/^[0-9a-f]{40}$/);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toBe(h4);
    expect(h1).not.toContain('203.0.113.5');
  });
});
