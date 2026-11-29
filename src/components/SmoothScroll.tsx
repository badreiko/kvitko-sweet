import { useEffect } from 'react';
import Lenis from 'lenis';

export default function SmoothScroll({ children }: { children: React.ReactNode }) {
    useEffect(() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        let lenis: Lenis | undefined;
        let frame = 0;

        function raf(time: number) {
            if (!lenis) return;
            lenis.raf(time);
            frame = requestAnimationFrame(raf);
        }

        const syncMotion = () => {
            cancelAnimationFrame(frame);
            frame = 0;
            lenis?.destroy();
            lenis = undefined;
            if (reduced.matches) return;

            lenis = new Lenis({
                duration: 1.2,
                easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
                orientation: 'vertical',
                gestureOrientation: 'vertical',
                wheelMultiplier: 1,
                touchMultiplier: 2,
                prevent: (node) => Boolean(node.closest(
                    '[role="dialog"], [data-radix-scroll-area-viewport], [data-lenis-prevent]'
                )),
            });
            frame = requestAnimationFrame(raf);
        };

        syncMotion();
        reduced.addEventListener('change', syncMotion);
        return () => {
            reduced.removeEventListener('change', syncMotion);
            cancelAnimationFrame(frame);
            lenis?.destroy();
            lenis = undefined;
        };
    }, []);

    return <>{children}</>;
}
