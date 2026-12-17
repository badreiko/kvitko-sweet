import { describe, expect, it } from 'vitest';
import { IMAGE_UPLOAD_METADATA, validateImageFile } from './imageCompression';

const file = (mb: number, type = 'image/jpeg') => ({ type, size: mb * 1024 * 1024 }) as File;

describe('image uploads', () => {
  it('accepts originals up to 20 MB and images only', () => {
    expect(validateImageFile(file(6))).toBeNull();
    expect(validateImageFile(file(20))).toBeNull();
    expect(validateImageFile(file(20.1))).toContain('20 MB');
    expect(validateImageFile(file(1, 'application/pdf'))).toBe('Soubor musí být obrázek.');
  });

  it('lets browsers keep uploaded photos', () => {
    expect(IMAGE_UPLOAD_METADATA).toEqual({ contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
  });
});
