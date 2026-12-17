import type { HeroThemeId } from '@/firebase/services/settingsService';
import { previewProducts } from '@/lib/optimizedPreview';
import { useQuery } from '@tanstack/react-query';
import { getAllProducts } from '@/firebase/services/productService';
import { getActiveCategories } from '@/firebase/services/categoryService';
import { getAllPublishedPosts } from '@/firebase/services/blogService';
import { getActiveTestimonials } from '@/firebase/services/testimonialService';
import { useFulfillment } from '@/context/FulfillmentContext';
import { useMemo } from 'react';
import { getAllFlowers } from '@/firebase/services/flowerService';
import { atelierFlowers, homeArticles, homeSelection, visibleBlocks, type HomePageSettings, type HomeCounts } from '@/lib/homePage';

const queryDefaults = { staleTime: 0, refetchOnWindowFocus: false };

export function useHomeCatalog() {
  const products = useQuery({ ...queryDefaults, queryKey: ['home', 'products'], queryFn: () => getAllProducts() });
  const categories = useQuery({ ...queryDefaults, queryKey: ['home', 'categories'], queryFn: () => getActiveCategories() });
  return { products, categories };
}

export function useHomeData(page: HomePageSettings, editing = false, seasonal?: { themeId: HeroThemeId; pins: string[] }) {
  const hidden = editing ? [] : page.hidden;
  const flowers = useQuery({
    ...queryDefaults, queryKey: ['home', 'flowers'], queryFn: () => getAllFlowers(), select: atelierFlowers, enabled: !hidden.includes('atelier'),
  });
  const { products, categories } = useHomeCatalog();
  const blog = useQuery({
    ...queryDefaults, queryKey: ['home', 'blog'], queryFn: () => getAllPublishedPosts(), enabled: !hidden.includes('blog'),
  });
  const reviews = useQuery({
    ...queryDefaults, queryKey: ['home', 'reviews'], queryFn: () => getActiveTestimonials(10), enabled: !hidden.includes('reviews'),
  });
  const fulfillment = useFulfillment();
  const selection = useMemo(() => homeSelection(products.data ?? [], categories.data ?? [], page),
    [products.data, categories.data, page]);
  const { themeId, pins } = seasonal ?? {};
  const picks = useMemo(() => themeId && pins
    ? previewProducts(products.data ?? [], categories.data ?? [], themeId, pins, page.productCount)
    : [], [products.data, categories.data, themeId, pins, page.productCount]);
  const featured = picks.length ? picks : selection.featured;
  const posts = homeArticles(blog.data ?? [], page);
  const counts: HomeCounts = {
    products: featured.length,
    occasions: selection.occasions.length,
    categories: categories.data?.length ?? 0,
    delivery: fulfillment.loading ? 0 : Number(fulfillment.delivery || !!fulfillment.address),
    atelier: flowers.data?.length ?? 0,
    reviews: reviews.data?.length ?? 0,
    blog: posts.length,
  };
  const queries = [products, categories, blog, reviews, flowers];
  return {
    ...selection, featured,
    sectionCounts: counts,
    visible: visibleBlocks(page, counts),
    products: products.data ?? [],
    categories: categories.data ?? [],
    articles: blog.data ?? [],
    posts,
    reviews: hidden.includes('reviews') ? [] : reviews.data ?? [],
    zones: fulfillment.zones,
    flowers: flowers.data ?? [],
    loadingFlowers: flowers.isLoading,
    loadingProducts: products.isLoading,
    loading: fulfillment.loading || queries.some(q => q.isLoading),
    error: fulfillment.error || queries.some(q => q.isError),
  };
}
