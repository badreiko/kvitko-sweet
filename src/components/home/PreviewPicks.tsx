import { ProductCard } from '@/components/ProductCard';
import type { Product } from '@/firebase/services/productService';
import { previewPicksGridClass } from '@/lib/previewPicks';

export function PreviewPicks({ products }: { products: Product[] }) {
  if (!products.length) return null;
  return (
    <div className={previewPicksGridClass(products.length)}>
      {products.map(product => <ProductCard key={product.id} product={product} />)}
    </div>
  );
}
