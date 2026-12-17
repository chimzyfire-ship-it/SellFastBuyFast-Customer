export const shoppable = p => Boolean(p?.inStock && !p.merchantVacationMode);

export function purchaseIds(orders) {
  return [...new Set(orders.filter(o => ['completed', 'delivered'].includes(o.apiStatus))
    .flatMap(o => o.items.map(line => line.productId)).filter(Boolean))].slice(0, 12);
}

// Rank on the device. No activity from a different account or guest session
// influences the next shopper, and no search terms go to an analytics service.
export function recommend(products, saved, recent, searches) {
  const categories = new Map();
  const seen = new Set();
  for (const [items, weight] of [[saved, 3], [recent, 2]]) {
    items.slice(0, 20).forEach((p, i) => {
      seen.add(p.id);
      if (p.category) categories.set(p.category, (categories.get(p.category) || 0) + weight / (1 + i));
    });
  }
  const terms = searches.slice(0, 4).map(s => s.toLowerCase()).filter(s => s.length > 2);
  const score = p => (categories.get(p.category) || 0) +
    (terms.some(t => [p.name, p.brand, p.merchant].some(v => v?.toLowerCase().includes(t))) ? 2 : 0);
  return products.filter(p => shoppable(p) && !seen.has(p.id) && score(p) > 0)
    .sort((a, b) => score(b) - score(a)).slice(0, 8);
}
