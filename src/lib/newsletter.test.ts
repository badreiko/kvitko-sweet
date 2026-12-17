// Тесты чистых хелперов newsletter double opt-in (netlify/functions/_lib/newsletter.cjs).
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const newsletter: any = require('../../netlify/functions/_lib/newsletter.cjs');

describe('newsletter token and expiry helpers', () => {
  it('generates valid 64-char lowercase hex tokens', () => {
    const t1 = newsletter.generateToken();
    const t2 = newsletter.generateToken();
    expect(t1).toMatch(/^[0-9a-f]{64}$/);
    expect(t2).toMatch(/^[0-9a-f]{64}$/);
    expect(t1).not.toBe(t2);
    expect(newsletter.isValidToken(t1)).toBe(true);
  });

  it('rejects invalid token formats', () => {
    expect(newsletter.isValidToken('a'.repeat(63))).toBe(false);
    expect(newsletter.isValidToken('a'.repeat(65))).toBe(false);
    expect(newsletter.isValidToken('A'.repeat(64))).toBe(false);
    expect(newsletter.isValidToken('g'.repeat(64))).toBe(false);
    expect(newsletter.isValidToken('')).toBe(false);
    expect(newsletter.isValidToken(null)).toBe(false);
    expect(newsletter.isValidToken(123)).toBe(false);
  });

  it('computes 48h pending expiry and evaluates expiration', () => {
    const now = 1_700_000_000_000;
    const exp = newsletter.pendingExpiryMs(now);
    expect(exp).toBe(now + 48 * 60 * 60 * 1000);
    expect(newsletter.isPendingExpired(exp, now)).toBe(false);
    expect(newsletter.isPendingExpired(exp, exp - 1)).toBe(false);
    expect(newsletter.isPendingExpired(exp, exp)).toBe(true);
    expect(newsletter.isPendingExpired(exp, exp + 1)).toBe(true);
    expect(newsletter.isPendingExpired(Number.NaN, now)).toBe(true);
    expect(newsletter.isPendingExpired(null, now)).toBe(true);
  });
});

describe('site URL and confirmation URL builders', () => {
  it('resolves SITE_URL with trailing slash stripping and safe scheme check', () => {
    expect(newsletter.getSiteUrl({})).toBe('https://kvitko-sweet.netlify.app');
    expect(newsletter.getSiteUrl({ SITE_URL: '' })).toBe('https://kvitko-sweet.netlify.app');
    expect(newsletter.getSiteUrl({ SITE_URL: 'https://kvitko.cz/' })).toBe('https://kvitko.cz');
    expect(newsletter.getSiteUrl({ SITE_URL: '  http://localhost:8888/// ' })).toBe('http://localhost:8888');
    expect(newsletter.getSiteUrl({ SITE_URL: 'javascript:alert(1)' })).toBe('https://kvitko-sweet.netlify.app');
    expect(newsletter.getSiteUrl({ SITE_URL: 'ftp://example.com' })).toBe('https://kvitko-sweet.netlify.app');
    expect(newsletter.getSiteUrl({ SITE_URL: 'kvitko.cz' })).toBe('https://kvitko-sweet.netlify.app');
  });

  it('builds confirmation link', () => {
    const token = 'a'.repeat(64);
    expect(newsletter.buildConfirmUrl('https://kvitko.cz/', token)).toBe(
      `https://kvitko.cz/.netlify/functions/newsletter-confirm?token=${token}`
    );
  });

  it('builds confirmation and welcome emails in Czech', () => {
    const url = `https://kvitko-sweet.netlify.app/.netlify/functions/newsletter-confirm?token=${'b'.repeat(64)}`;
    const confirm = newsletter.buildConfirmationEmail(url);
    expect(confirm.subject).toBe('Potvrďte odběr novinek Kvitko Sweet');
    expect(confirm.html).toContain(url);
    expect(confirm.html).toContain('bude do 48 hodin automaticky smazána');
    expect(confirm.html).not.toContain('nebude nikam uložena');

    const welcome = newsletter.buildWelcomeEmail();
    expect(welcome.subject).toBe('Vítejte v Kvitko Sweet 🌸');
    expect(welcome.html).toContain('Děkujeme za odběr novinek');
  });
});
