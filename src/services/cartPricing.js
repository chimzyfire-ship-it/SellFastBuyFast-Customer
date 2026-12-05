export function unitPriceMinor(product) {
  return product.priceMinor ?? Math.round(product.price * 100);
}

export function bagSubtotalMinor(cart) {
  return cart.reduce((sum, line) => sum + unitPriceMinor(line.product) * line.quantity, 0);
}

export function bagLineKey({ product, color, size }) {
  return product.defaultVariantId || JSON.stringify([product.id, color, size]);
}
