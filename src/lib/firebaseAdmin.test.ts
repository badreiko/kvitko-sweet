// Тесты чистой функции parsePrivateKey из netlify/functions/_lib/firebaseAdmin.cjs.
// Firebase Admin здесь НЕ инициализируется.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { parsePrivateKey }: any = require('../../netlify/functions/_lib/firebaseAdmin.cjs');

describe('parsePrivateKey', () => {
  it('returns empty string for non-string or empty/whitespace values', () => {
    expect(parsePrivateKey(undefined)).toBe('');
    expect(parsePrivateKey(null)).toBe('');
    expect(parsePrivateKey(123)).toBe('');
    expect(parsePrivateKey({})).toBe('');
    expect(parsePrivateKey('')).toBe('');
    expect(parsePrivateKey('   \t\n  ')).toBe('');
    expect(parsePrivateKey('""')).toBe('');
    expect(parsePrivateKey("''")).toBe('');
  });

  it('replaces escaped \\n sequences in unquoted keys and trims outer whitespace', () => {
    const raw = '  -----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n  ';
    expect(parsePrivateKey(raw)).toBe('-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n');
  });

  it('preserves real newlines when already present', () => {
    const raw = '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----';
    expect(parsePrivateKey(raw)).toBe(raw);
  });

  it('strips exactly one pair of surrounding double or single quotes', () => {
    expect(parsePrivateKey('"line1\\nline2"')).toBe('line1\nline2');
    expect(parsePrivateKey("  'line1\\nline2'  ")).toBe('line1\nline2');
    expect(parsePrivateKey('\'"nested\\nkey"\'')).toBe('"nested\nkey"');
    expect(parsePrivateKey('"\'nested\\nkey\'"')).toBe("'nested\nkey'");
  });

  it('does not strip mismatched or single quotes', () => {
    expect(parsePrivateKey('"mismatched\\nkey\'')).toBe('"mismatched\nkey\'');
    expect(parsePrivateKey('"')).toBe('"');
  });
});
