import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { isHomePreview } from '@/lib/homePreview';
import { HERO_SCENES, sceneData, type HeroSceneId } from '@/lib/heroScenes';
import {
  createLayers, pickLayer, settleLayers, startPulse, stepLayers,
  type AlphaMap, type LayerState, type Pointer,
} from '@/lib/heroScenes/physics';
import { sceneAssetUrl } from '@/lib/heroScenes/assets';

/**
 * Сцена Hero из отдельных слоёв (прототип Halloween-Complete): каждый цветок
 * отдельно отталкивается от курсора или пальца. Обычные <img> вместо Three.js —
 * тот же вид без 600 КБ библиотеки. Цикл анимации крутится только пока что-то
 * движется. Компонент грузится лениво — только когда у темы выбрана сцена.
 */

/** Альфа-карта слоя в уменьшенном виде (96 px) — для попадания курсором по форме цветка. */
function alphaMap(img: HTMLImageElement): AlphaMap {
  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return { width: 1, height: 1, ratio: 1, alpha: new Uint8Array(1) };
  }
  const width = 96;
  const height = Math.max(1, Math.round((width * img.naturalHeight) / img.naturalWidth));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const alpha = new Uint8Array(width * height);
  if (context) {
    context.drawImage(img, 0, 0, width, height);
    const data = context.getImageData(0, 0, width, height).data;
    for (let index = 0; index < alpha.length; index++) alpha[index] = data[index * 4 + 3];
  }
  return { width, height, ratio: img.naturalHeight / img.naturalWidth, alpha };
}

interface HeroSceneProps {
  scene: HeroSceneId;
  simplified?: boolean;
  /** Меняется → по сцене проходит волна (например, при наведении на кнопку). */
  pulse?: number;
  /** В предпросмотре админки сцена не перехватывает касания. */
  interactive?: boolean;
  className?: string;
  style?: CSSProperties;
}

export default function HeroScene({ scene, simplified, pulse = 0, interactive = true, className = '', style }: HeroSceneProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const layersRef = useRef<LayerState[]>([]);
  const mapsRef = useRef<Record<string, AlphaMap>>({});
  const pointerRef = useRef<Pointer>({ x: 0, y: 0, on: false });
  const kickRef = useRef<() => void>(() => undefined);
  const [loadedScene, setLoadedScene] = useState<HeroSceneId | null>(null);
  const loaded = loadedScene === scene;
  const [animating, setAnimating] = useState(false);
  const reducedRef = useRef(false);
  const { view, layers: original } = sceneData(scene);
  // Убираем только отдельные лепестки и листья по краям. Геометрия и физика букета остаются прежними.
  const specs = useMemo(() => {
    if (!simplified) return original;
    if (scene === 'autumn-vase') return original.filter(([name, x]) => !(name === 'fallen-leaf' && x > 780));
    if (scene === 'witch-hat') return original.filter(([name, x, , width]) =>
      !(name.includes('petal') && width <= 32) && !(name === 'fallen-leaf' && x < 220));
    return original;
  }, [original, scene, simplified]);
  // Кадр сцены: всё видимое целиком, без обрезки.
  const [vx, vy, vx1, vy1] = view;
  const vw = vx1 - vx;
  const vh = vy1 - vy;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    setLoadedScene(null);
    setAnimating(false);
    mapsRef.current = {};
    pointerRef.current = { x: 0, y: 0, on: false };
    reducedRef.current = reduced.matches;
    const layers = createLayers(specs);
    layersRef.current = layers;
    let frame = 0;
    let previous: number | null = null;
    let visible = false;
    let cancelled = false;
    // Сцена в единицах → пиксели: обновляется при изменении размера.
    let scale = stage.clientWidth / vw;

    const paint = (layer: LayerState) => {
      const el = imgRefs.current[layer.i];
      if (el) el.style.transform = `translate(-50%,-50%) translate(${(layer.dx * scale).toFixed(2)}px,${(layer.dy * scale).toFixed(2)}px) rotate(${(layer.a + layer.r).toFixed(4)}rad)`;
    };

    layers.forEach(paint);

    const tick = (time: number) => {
      frame = 0;
      if (cancelled || reduced.matches || !visible || document.hidden) {
        setAnimating(false);
        return;
      }
      const dt = previous === null ? 0 : Math.max(0, Math.min((time - previous) / 1000, 0.032));
      previous = time;
      const pointer = pointerRef.current;
      const selected = pickLayer(layers, mapsRef.current, pointer);
      const busy = stepLayers(layers, selected, pointer, dt);
      for (const layer of layers) if (layer.moving) paint(layer);
      frame = busy ? requestAnimationFrame(tick) : 0;
      if (!busy) setAnimating(false);
    };
    const kick = () => {
      if (reduced.matches || cancelled || frame || !visible || document.hidden) return;
      previous = null;
      setAnimating(true);
      frame = requestAnimationFrame(tick);
    };
    kickRef.current = kick;
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = null;
      pointerRef.current.on = false;
      setAnimating(false);
    };
    const visibility = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible && !document.hidden) kick();
      else pause();
    });
    visibility.observe(stage);
    const onVisibilityChange = () => {
      if (document.hidden) pause();
      else kick();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const resize = new ResizeObserver(() => {
      scale = stage.clientWidth / vw;
      layers.forEach(paint);
    });
    resize.observe(stage);

    // Все слои показываются разом, когда загружены, — без «выпрыгивания» по одному.
    const assets = [...new Set(specs.map(([asset]) => asset))];
    Promise.all(assets.map(asset => new Promise<void>(resolve => {
      const url = sceneAssetUrl(asset);
      if (!url) { resolve(); return; }
      const img = new Image();
      img.onload = () => {
        try { if (!cancelled) mapsRef.current[asset] = alphaMap(img); } catch { /* без альфа-карты слой просто не реагирует */ }
        resolve();
      };
      img.onerror = () => resolve();
      img.src = url;
    }))).then(() => {
      if (cancelled) return;
      setLoadedScene(scene);
      // Мягкая волна при появлении.
      if (!reduced.matches) { startPulse(layers, 0.45); kick(); }
    });

    const onReducedChange = () => {
      reducedRef.current = reduced.matches;
      if (!reduced.matches) { kick(); return; }
      pause();
      settleLayers(layers);
      layers.forEach(paint);
    };
    reduced.addEventListener?.('change', onReducedChange);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      kickRef.current = () => undefined;
      reduced.removeEventListener?.('change', onReducedChange);
    };
  }, [scene, specs, vw]);

  useEffect(() => {
    if (!pulse || !loaded || reducedRef.current) return;
    startPulse(layersRef.current, 1);
    kickRef.current();
  }, [pulse, loaded]);

  const releasePointer = useCallback((event?: Pick<PointerEvent, 'type' | 'pointerType'>) => {
    if (event?.type === 'pointerup' && event.pointerType === 'mouse') return;
    if (!pointerRef.current.on) return;
    pointerRef.current.on = false;
    kickRef.current();
  }, []);
  const updatePointer = useCallback((event: Pick<PointerEvent, 'clientX' | 'clientY'>) => {
    if (reducedRef.current || !stageRef.current) return;
    const box = stageRef.current.getBoundingClientRect();
    if (!box.width || !box.height || event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) return releasePointer();
    pointerRef.current = {
      x: vx + ((event.clientX - box.left) / box.width) * vw,
      y: vy + ((event.clientY - box.top) / box.height) * vh,
      on: true,
    };
    kickRef.current();
  }, [vx, vy, vw, vh, releasePointer]);

  // В iframe корень inert, чтобы исключить покупки и переходы. Координаты
  // доступны на документе без включения кнопок и ссылок страницы.
  useEffect(() => {
    if (!interactive || !isHomePreview()) return;
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    document.addEventListener('pointermove', updatePointer, options);
    document.addEventListener('pointerdown', updatePointer, options);
    document.addEventListener('pointerup', releasePointer, options);
    document.addEventListener('pointercancel', releasePointer, options);
    document.documentElement.addEventListener('pointerleave', releasePointer, options);
    document.addEventListener('scroll', () => releasePointer(), options);
    return () => controller.abort();
  }, [interactive, updatePointer, releasePointer]);

  return (
    <div
      ref={stageRef}
      data-scene={scene}
      role="img"
      aria-label={HERO_SCENES[scene].ariaLabel}
      className={`hero-scene ${loaded ? 'is-loaded' : ''} ${animating ? 'is-animating' : ''} ${className}`}
      style={style}
      onPointerMove={interactive ? updatePointer : undefined}
      onPointerDown={interactive ? updatePointer : undefined}
      onPointerLeave={interactive ? releasePointer : undefined}
      onPointerUp={interactive ? releasePointer : undefined}
      onPointerCancel={interactive ? releasePointer : undefined}
    >
      {specs.map(([asset, x, y, w, a, opacity, moving], index) => (
        <img
          key={index}
          ref={el => { imgRefs.current[index] = el; }}
          src={sceneAssetUrl(asset)}
          alt=""
          draggable={false}
          decoding="async"
          className={moving ? 'is-moving' : undefined}
          style={{
            left: `${((x - vx) / vw) * 100}%`,
            top: `${((y - vy) / vh) * 100}%`,
            width: `${(w / vw) * 100}%`,
            opacity,
            transform: `translate(-50%,-50%) rotate(${a}rad)`,
          }}
        />
      ))}
    </div>
  );
}
