// Width is the usable viewport after screen insets, before list padding.
export const PRODUCT_GAP = 12;
export const PRODUCT_INSET = 16;

export function productLayout(width, columns = 2) {
  const viewport = Math.max(1, width - 2 * PRODUCT_INSET);
  const cardWidth = (viewport - PRODUCT_GAP * (columns - 1)) / columns;
  return { cardWidth, step: cardWidth + PRODUCT_GAP };
}

export function shelfLayout(width, count, fontScale) {
  const columns = Math.max(1, Math.min(count, Math.floor(width / (fontScale > 1.3 ? 260 : 160)) || 1));
  return { columns, ...productLayout(width, columns) };
}
