import { describe, expect, it } from 'vitest';
import { getSafeMapEmbedUrl, isValidMapEmbedUrl } from './mapEmbed';

describe('map embed URLs', () => {
  it.each([
    'https://www.google.com/maps/embed?pb=test',
    'https://maps.google.com/maps/embed/v1/place?key=test',
    'https://google.com/maps/embed'
  ])('accepts %s', url => {
    expect(isValidMapEmbedUrl(url)).toBe(true);
    expect(getSafeMapEmbedUrl(`  ${url}  `)).toBe(url);
  });

  it.each([
    'javascript:alert(1)', 'data:text/html,test',
    'http://www.google.com/maps/embed', '//www.google.com/maps/embed',
    'https://google.com.evil.com/maps/embed', 'https://evilgoogle.com/maps/embed',
    'https://www.google.com@evil.com/maps/embed',
    'https://user@google.com/maps/embed', 'https://user:password@google.com/maps/embed',
    'https://:password@google.com/maps/embed',
    'https://www.google.com/maps', 'https://www.google.com/maps/Embed',
    'https://www.google.com/', 'not a URL', '', '  ', null, undefined, 42, {}, []
  ])('rejects %j', url => {
    expect(isValidMapEmbedUrl(url)).toBe(false);
    expect(getSafeMapEmbedUrl(url)).toBeNull();
  });
});
