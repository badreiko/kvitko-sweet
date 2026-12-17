import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '@/firebase/services/productService';
import { previewPicksGridClass } from '@/lib/previewPicks';
import { PreviewPicks } from './PreviewPicks';

vi.mock('@/context/CartContext', () => ({
  useCart: () => ({ cart: [], addToCart: vi.fn(), loading: false }),
}));

const makeProduct = (id: string, name: string): Product => ({
  id,
  name,
  slug: id,
  description: `Popis ${name}`,
  price: 590,
  imageUrl: `/${id}.webp`,
  category: 'bouquets',
  featured: true,
  inStock: true,
  stockQuantity: 5,
  createdAt: new Date(0),
});

describe('PreviewPicks', () => {
  it('chooses balanced grid columns for 1, 2, 3 and 4 products on phone and desktop', () => {
    expect(previewPicksGridClass(1)).toContain('grid-cols-1');
    expect(previewPicksGridClass(1)).toContain('max-w-xs');

    expect(previewPicksGridClass(2)).toContain('grid-cols-2');
    expect(previewPicksGridClass(2)).toContain('max-w-2xl');

    expect(previewPicksGridClass(3)).toContain('grid-cols-2');
    expect(previewPicksGridClass(3)).toContain('md:grid-cols-3');
    expect(previewPicksGridClass(3)).toContain('[&>:last-child]:col-span-2');

    expect(previewPicksGridClass(4)).toContain('grid-cols-2');
    expect(previewPicksGridClass(4)).toContain('md:grid-cols-4');
  });

  it.each([1, 2, 3, 4])('renders only the %i given catalogue products with no builder link', count => {
    const items = Array.from({ length: count }, (_, i) => makeProduct(`p${i + 1}`, `Kytice ${i + 1}`));
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PreviewPicks products={items} />
      </MemoryRouter>,
    );

    for (const item of items) {
      expect(html).toContain(item.name);
      expect(html).toContain(`/product/${item.slug}`);
    }
    const productLinks = html.match(/href="\/product\/p\d+"/g) ?? [];
    expect(productLinks).toHaveLength(count);
    expect(html).not.toContain('#season-atelier');
    expect(html).not.toContain('Sezónní návrh');
    expect(html).not.toContain('/custom-bouquet');
  });

  it.each([5, 8, 12])('shows all %i products in the phone grid and in the carousel', count => {
    const items = Array.from({ length: count }, (_, i) => makeProduct(`p${i + 1}`, `Kytice ${i + 1}`));
    const html = renderToStaticMarkup(<MemoryRouter><PreviewPicks products={items} /></MemoryRouter>);
    expect(html.match(/href="\/product\/p\d+"/g)).toHaveLength(count * 2);
    expect(html).toContain('Další produkty');
    expect(previewPicksGridClass(count)).toContain('md:hidden');
    expect(previewPicksGridClass(count).includes('last-child')).toBe(count % 2 === 1);
  });

  it('renders nothing when no products are passed', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PreviewPicks products={[]} />
      </MemoryRouter>,
    );
    expect(html).toBe('');
  });
});
