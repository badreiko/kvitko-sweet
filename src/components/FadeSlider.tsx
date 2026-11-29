// src/components/FadeSlider.tsx
import { useState, useEffect, useRef, useCallback } from 'react';
import { SmartImage } from '@/components/SmartImage';

interface FadeSliderProps {
    images: string[];
    fallbackImage?: string;
    interval?: number; // в миллисекундах
    alt?: string;
    className?: string;
    /** 'cover' — фото заполняет рамку (обрезая края), 'contain' — целиком. */
    fit?: 'cover' | 'contain';
}

/**
 * Компонент слайдера с плавным переходом (fade) между изображениями.
 * Автоматически переключает изображения по таймеру.
 */
export function FadeSlider({
    images,
    fallbackImage,
    interval = 5000,
    alt = 'Obrázek prezentace',
    className = '',
    fit = 'contain',
}: FadeSliderProps) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const transitionRef = useRef<ReturnType<typeof setTimeout>>();

    // Определяем список изображений для показа
    const displayImages = images.length > 0 ? images : (fallbackImage ? [fallbackImage] : []);

    // Стабильный ключ: новый массив с теми же URL не перезапускает автопрокрутку
    const imagesKey = images.join('|');
    const slideCount = displayImages.length;
    const safeIndex = Math.min(currentIndex, Math.max(0, slideCount - 1));
    const transitionTo = useCallback((index?: number) => {
        clearTimeout(transitionRef.current);
        setIsTransitioning(true);
        transitionRef.current = setTimeout(() => {
            setCurrentIndex(prev => index === undefined
                ? (Math.min(prev, slideCount - 1) + 1) % slideCount
                : Math.min(index, slideCount - 1));
            setIsTransitioning(false);
            transitionRef.current = undefined;
        }, 500);
    }, [slideCount]);

    useEffect(() => {
        setCurrentIndex(prev => Math.min(prev, Math.max(0, slideCount - 1)));
        setIsTransitioning(false);
        const timer = slideCount > 1 ? setInterval(() => {
            if (transitionRef.current === undefined) transitionTo();
        }, interval) : undefined;

        return () => {
            clearInterval(timer);
            clearTimeout(transitionRef.current);
            transitionRef.current = undefined;
        };
    }, [imagesKey, fallbackImage, slideCount, interval, transitionTo]);

    // Если нет изображений - ничего не показываем
    if (displayImages.length === 0) {
        return null;
    }

    return (
        <div className={`relative overflow-hidden ${className}`}>
            <SmartImage
                src={displayImages[safeIndex]}
                alt={alt}
                fillParent
                // SmartImage переходит на object-cover, когда задана фокусная точка.
                focalPoint={fit === 'cover' ? { x: 0.5, y: 0.5 } : undefined}
                contentBg="bg-muted/30"
                wrapperClassName="absolute inset-0"
                className={`transition-opacity duration-500 ${isTransitioning ? 'opacity-0' : 'opacity-100'}`}
            />

            {/* Индикаторы (точки) */}
            {displayImages.length > 1 && (
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
                    {displayImages.map((_, index) => (
                        <button
                            key={index}
                            onClick={() => transitionTo(index)}
                            className={`w-2 h-2 rounded-full transition-all ${index === safeIndex
                                    ? 'bg-white w-4'
                                    : 'bg-white/50 hover:bg-white/75'
                                }`}
                            aria-label={`Přejít na obrázek ${index + 1}`}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default FadeSlider;
