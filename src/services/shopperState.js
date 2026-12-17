// Keep catalogue content out of account storage. Prices saved here are the last
// prices seen by the buyer and must still be checked against a checkout quote.
export function snapshotOf({ cart, savedProducts, addresses, selectedAddressId, recentlyViewed, searches }) {
  return {
    cart: cart.map(({ product, quantity, color, size }) => ({
      productId: product.id, variantId: product.defaultVariantId, quantity, color, size,
      name: product.name, merchantId: product.merchantId, merchant: product.merchant,
      priceMinor: product.priceMinor ?? Math.round(product.price * 100),
    })),
    saved: savedProducts.map(p => p.id),
    addresses, selectedAddressId,
    recent: recentlyViewed.map(p => p.id), searches,
  };
}

export function restoreShopping(snapshot, products) {
  const byId = new Map(products.map(product => [product.id, product]));
  const available = ids => ids.map(id => byId.get(id)).filter(Boolean);
  return {
    cart: snapshot.cart.map(line => {
      const item = byId.get(line.productId);
      const variant = item?.variants?.find(v => v.id === line.variantId);
      const price = line.priceMinor / 100;
      return {
        color: line.color, size: line.size, quantity: line.quantity,
        product: {
          id: line.productId, name: line.name, merchant: line.merchant, merchantId: line.merchantId,
          ...item, defaultVariantId: line.variantId, priceMinor: line.priceMinor, price,
          formattedPrice: '₦' + price.toLocaleString('en-NG'),
          inStock: Boolean(variant && variant.availableQuantity > 0 && !item.merchantVacationMode),
        },
      };
    }),
    savedProducts: available(snapshot.saved), recentlyViewed: available(snapshot.recent),
    searches: snapshot.searches, addresses: snapshot.addresses, selectedAddressId: snapshot.selectedAddressId,
  };
}

export function recentSearch(previous, query) {
  const text = query?.trim().slice(0, 120);
  if (!text) return previous;
  return [text, ...previous.filter(s => s.toLowerCase() !== text.toLowerCase())].slice(0, 8);
}

// One in-flight write per session. A newer tap replaces queued work, never an
// in-flight revision. Device state is written immediately, even while offline.
export function createSync({ revision, saveLocal, saveRemote, notify }) {
  let latest;
  let writing = false;
  let stopped = false;
  let pending;
  let last;
  const persist = (value, dirty) => saveLocal({ ...value, revision, dirty }).catch(() => {
    if (!stopped) notify('device');
  });
  async function flush() {
    if (writing || stopped || !pending) return;
    writing = true;
    try {
      while (pending && !stopped) {
        const data = pending;
        pending = null;
        const result = await saveRemote(revision, snapshotOf(data));
        if (stopped) return;
        revision = result.revision;
        // Persist the newest local data with the revision just acknowledged.
        await persist(latest, !!pending);
        if (!pending && !stopped) notify('saved');
      }
    } catch (error) {
      pending = latest;
      if (!stopped) notify(error.status === 409 ? 'conflict' : 'offline');
    } finally {
      writing = false;
    }
  }
  return {
    update(data, needsUpload) {
      if (last === data) return;
      last = latest = data;
      void persist(data, needsUpload);
      if (needsUpload) {
        pending = data;
        void flush();
      }
    },
    get dirty() { return !!pending || writing; },
    retry: flush,
    stop() { stopped = true; },
  };
}
