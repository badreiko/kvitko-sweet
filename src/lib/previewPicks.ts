const lastCentered = 'max-md:[&>:last-child]:col-span-2 max-md:[&>:last-child]:mx-auto max-md:[&>:last-child]:w-[calc(50%-0.375rem)]';

/**
 * Balanced responsive grid classes for catalogue products in the home
 * recommendations block (no orphan holes on phone or desktop). Above four
 * products the grid is the phone view; larger screens use the carousel.
 */
export function previewPicksGridClass(count: number): string {
  if (count <= 1) return 'mx-auto grid gap-3 md:gap-6 grid-cols-1 max-w-xs';
  if (count === 2) return 'mx-auto grid gap-3 md:gap-6 grid-cols-2 max-w-2xl';
  if (count === 3) return 'mx-auto grid gap-3 md:gap-6 grid-cols-2 md:max-w-5xl md:grid-cols-3 ' + lastCentered;
  if (count > 4) return 'grid gap-3 grid-cols-2 md:hidden' + (count % 2 ? ' ' + lastCentered : '');
  return 'mx-auto grid gap-3 md:gap-6 grid-cols-2 md:grid-cols-4';
}
