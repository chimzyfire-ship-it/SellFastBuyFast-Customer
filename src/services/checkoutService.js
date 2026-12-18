import { bagSubtotalMinor } from './cartPricing';
import { apiRequest, createIdempotencyKey } from './apiClient';

const redirectUrl = 'sellfastbuyfast://payment/callback';

// Only the isolated local launcher can skip opening a hosted payment page.
// Payment confirmation still comes from the authenticated verification endpoint.
export const sharedSandbox = process.env.EXPO_PUBLIC_CHECKOUT_SANDBOX === 'true'
  && process.env.EXPO_PUBLIC_API_URL === 'http://localhost:4180'
  && process.env.EXPO_PUBLIC_SUPABASE_URL === 'http://localhost:4181'
  && process.env.EXPO_PUBLIC_PAYMENT_MODE === 'paystack';

export const demoDelivery = process.env.EXPO_PUBLIC_PAYMENT_MODE !== 'paystack'
  && process.env.EXPO_PUBLIC_DELIVERY_MODE !== 'shipbubble';

function checkoutAddress(address) {
  return {
    contactName: address.recipient || address.contactName,
    contactPhone: address.phone || address.contactPhone,
    state: address.state,
    lga: address.lga || address.city,
    streetAddress: address.street || address.streetAddress,
    landmark: address.landmark || undefined,
  };
}

function checkoutInput(cart, address) {
  if (!address) throw new Error('Select a delivery address.');
  if (!cart.length) throw new Error('Your bag is empty.');
  const merchantId = cart[0].product?.merchantId;
  const items = cart.map((item) => ({
    variantId: item.variantId || item.product?.defaultVariantId,
    quantity: item.quantity,
  }));
  if (!merchantId || items.some((item) => !item.variantId)) {
    throw new Error('This bag contains preview products that are not available for live checkout.');
  }

  return { merchantId, items, deliveryAddress: checkoutAddress(address) };
}

export async function getDeliveryQuote(cart, address) {
  if (!address || !cart.length) throw new Error('Select a delivery address and add an item to your bag.');
  if (demoDelivery) {
    return {
      demo: true, feeMinor: 450000, courierName: 'Demo delivery',
      subtotalMinor: bagSubtotalMinor(cart),
    };
  }
  return apiRequest('/v1/orders/delivery-quote', {
    method: 'POST', body: checkoutInput(cart, address), timeoutMs: 22000,
  });
}

export async function createCheckout(cart, address, quoteId) {
  if (!quoteId) throw new Error('Refresh your delivery quote before payment.');
  return apiRequest('/v1/orders/checkout', {
    method: 'POST',
    idempotencyKey: 'checkout-' + quoteId,
    body: { ...checkoutInput(cart, address), deliveryQuoteId: quoteId },
    timeoutMs: 20_000,
  });
}

export function initializePayment(orderId) {
  return apiRequest('/v1/payments/initialize', {
    method: 'POST',
    idempotencyKey: createIdempotencyKey('payment'),
    body: { orderId, callbackUrl: redirectUrl },
    timeoutMs: 20_000,
  });
}

export function verifyPayment(reference) {
  return apiRequest(`/v1/payments/verify/${encodeURIComponent(reference)}`, { timeoutMs: 20_000 });
}

export { redirectUrl };
