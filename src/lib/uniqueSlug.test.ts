import { describe, expect, it, vi } from 'vitest';
import { generateUniqueSlug, MAX_SLUG_ATTEMPTS } from './uniqueSlug';

describe('generateUniqueSlug', () => {
  it('returns the base when available', async () => {
    expect(await generateUniqueSlug('rose', async () => false)).toBe('rose');
  });

  it.each([
    [['rose'], 'rose-2'],
    [['rose', 'rose-2'], 'rose-3'],
  ])('finds the next available candidate', async (taken, expected) => {
    expect(await generateUniqueSlug('rose', async slug => taken.includes(slug))).toBe(expected);
  });

  it('skips many taken candidates', async () => {
    const exists = vi.fn(async (slug: string) => slug !== 'rose-50');
    expect(await generateUniqueSlug('rose', exists)).toBe('rose-50');
    expect(exists).toHaveBeenCalledTimes(MAX_SLUG_ATTEMPTS);
  });

  it('uses a bounded deterministic lowercase alphanumeric fallback', async () => {
    const exists = vi.fn(async () => true);
    const result = await generateUniqueSlug('rose', exists, () => 0);
    expect(result).toBe('rose-000000');
    expect(result).toMatch(/^rose-[a-z0-9]{4,6}$/);
    expect(exists).toHaveBeenCalledTimes(MAX_SLUG_ATTEMPTS);
  });

  it('propagates errors from exists', async () => {
    const error = new Error('lookup failed');
    await expect(generateUniqueSlug('rose', async () => { throw error; })).rejects.toBe(error);
  });
});
