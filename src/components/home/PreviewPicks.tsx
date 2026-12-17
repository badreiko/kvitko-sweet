import { ProductCarousel } from '@/components/ProductCarousel';
import { ProductCard } from '@/components/ProductCard';
import type { Product } from '@/firebase/services/productService';
import { previewPicksGridClass } from '@/lib/previewPicks';

export function PreviewPicks({ products }: { products: Product[] }) {
  if (!products.length) return null;
  const grid = (
    <div className={previewPicksGridClass(products.length)}>
      {products.map(product => <ProductCard key={product.id} product={product} />)}
    </div>
  );
  if (products.length <= 4) return grid;
  return (
    <>
      <div className="hidden md:block"><ProductCarousel products={products} /></div>
      {grid}
    </>
  );
}
