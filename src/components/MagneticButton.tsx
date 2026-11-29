import { useEffect, useRef } from "react";
import { motion, useSpring } from "framer-motion";

interface MagneticButtonProps {
    children: React.ReactNode;
    className?: string;
}

export default function MagneticButton({ children, className = "" }: MagneticButtonProps) {
    const ref = useRef<HTMLDivElement>(null);
    const enabledRef = useRef(false);
    const spring = { stiffness: 150, damping: 15, mass: 0.1 };
    const x = useSpring(0, spring);
    const y = useSpring(0, spring);

    useEffect(() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
        const syncMotion = () => {
            enabledRef.current = !reduced.matches && finePointer.matches;
            if (!enabledRef.current) { x.jump(0); y.jump(0); }
        };
        syncMotion();
        reduced.addEventListener('change', syncMotion);
        finePointer.addEventListener('change', syncMotion);
        return () => {
            reduced.removeEventListener('change', syncMotion);
            finePointer.removeEventListener('change', syncMotion);
        };
    }, [x, y]);

    const handleMouse = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!enabledRef.current || event.pointerType !== 'mouse' || !ref.current) return;
        const { height, width, left, top } = ref.current.getBoundingClientRect();
        x.set((event.clientX - (left + width / 2)) * 0.2);
        y.set((event.clientY - (top + height / 2)) * 0.2);
    };

    const reset = () => {
        x.set(0);
        y.set(0);
    };

    return (
        <motion.div
            className={`inline-block ${className}`}
            ref={ref}
            onPointerMove={handleMouse}
            onPointerLeave={reset}
            onPointerCancel={reset}
            style={{ x, y }}
        >
            {children}
        </motion.div>
    );
}
