import { describe, it, expect } from 'vitest';
import { slugify } from './slugify';

describe('slugify', () => {
  it('strips Czech and Latin diacritics', () => {
    expect(slugify('Krásná růžová květina')).toBe('krasna-ruzova-kvetina');
    expect(slugify('Příliš žluťoučký kůň')).toBe('prilis-zlutoucky-kun');
    expect(slugify('Łódź Straße Đakovo')).toBe('lodz-strasse-dakovo');
  });
  it('transliterates Russian', () => {
    expect(slugify('Красивые цветы')).toBe('krasivye-tsvety');
    expect(slugify('Ёж Щука Юлия Яна Хлеб')).toBe('ezh-shchuka-yuliya-yana-khleb');
  });
  it('transliterates Ukrainian', () => {
    expect(slugify('Квіти України Єнот Ґанок')).toBe('kviti-ukraini-yenot-ganok');
    expect(slugify('Йосип')).toBe('yosip');
  });
  it('handles mixed scripts', () => {
    expect(slugify('Růže Цветы Квіти 123')).toBe('ruze-tsvety-kviti-123');
  });
  it.each(['', '   ', '✨💐', '!@#$%', '---', '___'])('provides a fallback for %j', text => {
    expect(slugify(text)).toMatch(/^item-[a-z0-9]+$/);
  });
  it('collapses and trims hyphens and lowercases', () => {
    expect(slugify('  A  --  B  ')).toBe('a-b');
  });
  it('is idempotent for valid slugs', () => {
    expect(slugify('krasna-kytice-123')).toBe('krasna-kytice-123');
  });
});
