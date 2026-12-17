import { ShopIcon } from '@/components/ShopIcon';
import { InfiniteMarquee } from '@/components/InfiniteMarquee';
import { RatingStrip } from '@/components/RatingStrip';
import { TestimonialCard } from '@/components/TestimonialCard';
import type { Testimonial } from '@/firebase/services/testimonialService';

export function HomeReviews({ testimonials, compact }: { testimonials: Testimonial[]; compact: boolean }) {
  if (!testimonials.length) return null;
  return (
    <section className="py-20 bg-muted/30">
      <div className="container-custom">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-background border border-border/50 text-sm font-medium text-muted-foreground mb-5 shadow-sm">
            <ShopIcon name="reviews" className="size-5" /> Naši zákazníci
          </div>
          <h2 className="text-3xl md:text-4xl font-serif font-bold mb-3 tracking-tight">Co říkají naši zákazníci</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Přečtěte si recenze od spokojených zákazníků, kteří si zamilovali naše květiny.
          </p>
          {/* Крупный агрегат-рейтинг ДО карусели. Одна цифра конвертит
              сильнее 10 отдельных карточек — Booking.com base practice. */}
          {testimonials.length >= 3 && <div className="mt-6 flex justify-center">
            <div className="inline-flex items-center gap-3 bg-background border border-border rounded-full px-5 py-2.5 shadow-sm">
              <RatingStrip testimonials={testimonials} variant="full" />
            </div>
          </div>}
        </div>
      </div>

      <div className="relative w-full overflow-hidden mt-8 -mx-4 md:mx-0 px-4 md:px-0">
        <InfiniteMarquee
          items={testimonials.map((t) => <TestimonialCard key={t.id} testimonial={t} />)}
          speed="slow"
        />

        {/* Если отзывов много, можно пустить второй ряд в обратную сторону */}
        {!compact && testimonials.length > 3 && (
          <InfiniteMarquee
            items={testimonials.slice().reverse().map((t) => <TestimonialCard key={`rev-${t.id}`} testimonial={t} />)}
            direction="right"
            speed="slow"
            className="mt-6 hidden md:flex"
          />
        )}
      </div>
    </section>
  );
}
