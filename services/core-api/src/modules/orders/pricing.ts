import { errors } from '../../lib/errors.js';

// Round half up once per merchandise line, including the full quantity.
function roundRatio(amount: number, numerator: number, denominator: number) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw errors.validation('Amount exceeds the supported range.');
  return Number((BigInt(amount) * BigInt(numerator) + BigInt(Math.floor(denominator / 2))) / BigInt(denominator));
}

export function includedVat(amountMinor: number, rateBps: number) {
  return roundRatio(amountMinor, rateBps, 10_000 + rateBps);
}

export function commission(amountMinor: number, rateBps: number) {
  return roundRatio(amountMinor, rateBps, 10_000);
}

export function pricingUnavailable() {
  return errors.unavailable('PRICING_UNAVAILABLE', 'Checkout pricing is unavailable for this bag. Please try again later.');
}
