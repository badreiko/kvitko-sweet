// src/components/ProductCard.tsx
import { useRef } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/CartContext";
import { SmartImage } from "@/components/SmartImage";
import { DepthImage } from "@/components/DepthImage";
import type { ProductDepthEffect } from "@/firebase/services/productService";
import { originalPrice } from "@/lib/catalogFilters";
import { productLimit, remainingQuantity } from "@/lib/cartUtils";
import { toast } from "sonner";

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    slug?: string;
    description: string;
    price: number;
    discountPrice?: number;
    imageUrl: string;
    imageOrientation?: "portrait" | "landscape" | "square";
    imageFocalPoint?: { x: number; y: number };
    category: string;
    featured?: boolean;
    isBestseller?: boolean;
    isNew?: boolean;
    stockQuantity?: number;
    inStock?: boolean;
    depthEffect?: ProductDepthEffect;
  };
}

export function ProductCard({ product }: ProductCardProps) {
  const { cart, addToCart, loading } = useCart();
  const limit = productLimit(product);
  const remaining = remainingQuantity(limit, cart.find(item => item.id === product.id)?.quantity ?? 0);
  const rootRef = useRef<HTMLDivElement>(null);

  const handleAddToCart = async () => {
    try {
      const added = await addToCart({
        id: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        stockQuantity: limit,
      });
      if (!added) return;
      toast.success(`${product.name} přidán do košíku`);
    } catch (error) {
      console.error('Failed to add to cart:', error);
      toast.error('Nepodařilo se přidat do košíku');
    }
  };

  const wasPrice = originalPrice(product);
  const depth = product.depthEffect;
  const hasDepth = !!(depth?.enabled && depth.foregroundUrl);

  // Обычное фото — и для товаров без слоёв, и как запасной вариант,
  // если слои эффекта объёма не загрузились.
  const plainImage = (
    <div className="absolute inset-0 overflow-hidden rounded-t-[24px] bg-muted/20">
      <SmartImage
        src={product.imageUrl}
        alt={product.name}
        fillParent
        initialOrientation={product.imageOrientation}
        // Фото всегда заполняет рамку 4:5 (раньше квадратные фото вписывались
        // целиком и под ними оставалась пустая полоса — названия «прыгали»).
        // Какую часть кадра оставить, задаёт фокусная точка в админке.
        focalPoint={product.imageFocalPoint ?? { x: 0.5, y: 0.5 }}
        contentBg="bg-muted/20"
        wrapperClassName="absolute inset-0"
        className="transition-transform duration-700 ease-out group-hover:scale-110"
      />
    </div>
  );

  return (
    <div ref={rootRef} className="group group/card relative z-0 h-full hover:z-20 focus-within:z-20">
      <Link
        to={`/product/${product.slug || product.id}`}
        className="group relative block h-full flex flex-col rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        {/* Без overflow-hidden на карточке: товар с эффектом объёма выступает
            за верх и бока фото. Обрезку по скруглению делают слои внутри. */}
        <Card className="shop-product border-border/40 bg-background/50 backdrop-blur-sm group-hover:bg-background/80 group-hover:shadow-2xl group-hover:shadow-primary/5 transition-all duration-500 h-full rounded-[24px] flex flex-col">
          <div className="relative aspect-[4/5]">
            {hasDepth && depth?.foregroundUrl ? (
              <DepthImage
                foregroundUrl={depth.foregroundUrl}
                backgroundUrl={depth.backgroundUrl}
                backgroundColor={depth.backgroundColor}
                alt={product.name}
                focalPoint={product.imageFocalPoint}
                fgScale={depth.fgScale}
                fgOffsetX={depth.fgOffsetX}
                fgOffsetY={depth.fgOffsetY}
                hoverTargetRef={rootRef}
                radius="24px 24px 0 0"
                fallback={plainImage}
              />
            ) : (
              plainImage
            )}

            {/* Trust-badges сверху-слева: Bestseller / Nový / Poslední kusy.
                Максимум 2 бейджа одновременно — иначе визуальный шум. */}
            <div className="absolute top-4 left-4 z-20 flex flex-col gap-1.5 items-start">
              {product.isBestseller && (
                <Badge className="bg-primary text-primary-foreground border-none px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide shadow-md">
                  Bestseller
                </Badge>
              )}
              {product.isNew && !product.isBestseller && (
                <Badge className="bg-secondary text-secondary-foreground border-none px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide shadow-md">
                  Novinka
                </Badge>
              )}
              {typeof product.stockQuantity === 'number' && product.stockQuantity > 0 && product.stockQuantity <= 3 && (
                <Badge className="bg-orange-500 text-white border-none px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide shadow-md animate-pulse">
                  Poslední {product.stockQuantity} {product.stockQuantity === 1 ? 'kus' : 'kusy'}
                </Badge>
              )}
            </div>

            {/* Featured сверху-справа (совместимо со старым дизайном) */}
            {product.featured && (
              <div className="absolute top-3 right-3 md:top-4 md:right-4 z-20">
                <Badge className="bg-white/90 text-season-accent hover:bg-white backdrop-blur-md shadow-sm border-none px-2.5 py-0.5 md:px-3 md:py-1 text-[11px] md:text-xs">
                  Oblíbené
                </Badge>
              </div>
            )}
          </div>

          <CardContent className="p-3.5 md:p-5 flex flex-col flex-1 relative rounded-b-[24px] bg-gradient-to-b from-transparent to-black/[0.01]">
            <h3 className="font-serif font-bold text-base md:text-xl leading-snug mb-1 group-hover:text-season-accent transition-colors line-clamp-1">
              {product.name}
            </h3>
            <p className="text-muted-foreground text-xs md:text-sm leading-relaxed mb-3 line-clamp-2 flex-1">
              {product.description}
            </p>
            <div className="flex justify-between items-center gap-2 mt-auto pt-2 border-t border-border/40">
              {/* Цена + опциональная перечёркнутая старая цена, если задана
                  discountPrice. discountPrice = «было», price = «стало». */}
              <div className="flex items-baseline gap-2">
                <p className="font-semibold text-base md:text-lg whitespace-nowrap">{product.price} Kč</p>
                {wasPrice !== null && (
                  <p className="text-xs md:text-sm text-muted-foreground line-through whitespace-nowrap">
                    {wasPrice} Kč
                  </p>
                )}
              </div>
              {/* Только для мыши: на телефоне невидимая надпись занимала место и цена переносилась. */}
              <span className="hidden md:flex text-sm font-medium text-season-accent opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-500 items-center gap-1">
                Detail <span className="text-lg leading-none">&rarr;</span>
              </span>
            </div>
          </CardContent>
        </Card>
      </Link>
      {/* Отступ в 1px совпадает с рамкой карточки; клики вне кнопки проходят к ссылке. */}
      <div className="absolute inset-x-0 top-0 m-px aspect-[4/5] z-10 overflow-hidden rounded-t-[24px] pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 [@media(hover:hover)]:group-hover/card:opacity-100 [@media(hover:hover)]:group-focus-within/card:opacity-100 transition-opacity duration-500" />
        <div className="absolute inset-x-0 bottom-0 p-4 pointer-events-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:translate-y-4 [@media(hover:hover)]:group-hover/card:opacity-100 [@media(hover:hover)]:group-hover/card:translate-y-0 [@media(hover:hover)]:group-focus-within/card:opacity-100 [@media(hover:hover)]:group-focus-within/card:translate-y-0 transition-all duration-500 flex gap-2">
          <Button
            className="w-full pointer-events-auto [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:group-hover/card:pointer-events-auto [@media(hover:hover)]:group-focus-within/card:pointer-events-auto bg-white/95 text-primary hover:bg-primary hover:text-white backdrop-blur-md shadow-xl border-none transition-colors"
            onClick={handleAddToCart}
            disabled={loading || !remaining}
          >
            {!limit ? 'Vyprodáno' : !remaining ? 'V košíku' : 'Do košíku'}
          </Button>
        </div>
      </div>
    </div>
  );
}
