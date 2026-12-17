export {};

// inert исключает и :hover. Показываем только визуальный отклик, без кликов и фокуса.
let active: HTMLElement | undefined;
let frame = 0;

function highlight(next?: HTMLElement) {
  if (next === active) return;
  active?.removeAttribute('data-preview-hover');
  next?.setAttribute('data-preview-hover', '');
  active = next;
}

function clear() {
  cancelAnimationFrame(frame);
  highlight();
}

function previewHover({ clientX, clientY, pointerType }: PointerEvent) {
  if (pointerType !== 'mouse' || !document.documentElement.dataset.previewStyle) return;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const menu = document.querySelector('.shop-mobile-menu');
    const targets = menu
      ? menu.querySelectorAll<HTMLElement>('nav a, button.bg-primary, a.border')
      : document.querySelectorAll<HTMLElement>(
        '.shop-header nav :is(a,button), .shop-actions > :is(button,a), .shop-product, ' +
        ':is(main,.shop-footer) :is(a,button):is(.bg-primary,.border.shadow-sm):not(:disabled)'
      );
    highlight(Array.from(targets).find(element => {
      const rect = element.getBoundingClientRect();
      return rect.width && clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
    }));
  });
}

document.addEventListener('pointermove', previewHover, { passive: true });
document.addEventListener('pointerleave', clear);
window.addEventListener('scroll', clear, { passive: true });
window.addEventListener('resize', clear);

// Внутри inert-корня разрешены только локальная прокрутка и раскрытие секций.
// Не перенаправляем клики на произвольные ссылки, кнопки, формы или корзину.
document.addEventListener('click', event => {
  if (!document.documentElement.hasAttribute('data-preview-optimized') ||
      document.querySelector('.shop-mobile-menu, .shop-header .bg-popover')) return;
  const header = document.querySelector('.shop-header')?.getBoundingClientRect();
  if (header && event.clientY < header.bottom) return;
  const controls = document.querySelectorAll<HTMLElement>(
    'main a[href$="#season-picks"], main a[href="#season-atelier"], .shop-footer summary, main button[type="button"][aria-controls="atelier-picker"]'
  );
  for (const element of controls) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) continue;
    if (element instanceof HTMLAnchorElement) {
      document.getElementById(element.hash.slice(1))?.scrollIntoView({ block: 'start' });
    } else if (element.parentElement instanceof HTMLDetailsElement) {
      element.parentElement.open = !element.parentElement.open;
    } else if (element instanceof HTMLButtonElement) {
      element.click();
    }
    return;
  }
});
