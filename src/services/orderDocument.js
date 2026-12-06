import { unitPriceMinor } from './cartPricing.js';

const money = minor => '₦' + (minor / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 });

export function orderDocument(order) {
  const demo = order.apiStatus === 'demo';
  const title = demo ? 'Demo order summary' : order.paymentReference ? 'Payment receipt' : 'Order summary';
  const meta = [
    ['Order', order.orderNumber || order.id],
    ['Order date', order.date && new Date(order.date).toLocaleDateString('en-GB')],
    ['Merchant', order.merchantName],
    ['Order status', order.status],
    ['Payment reference', order.paymentReference],
  ].filter(([, value]) => value);
  const items = order.items.map(line => {
    const unit = line.unitPriceMinor ?? unitPriceMinor(line.product);
    return {
      name: [line.name || line.product?.name, line.variant || line.size].filter(Boolean).join(' · '),
      detail: line.quantity + ' × ' + money(unit),
      amount: money(line.lineTotalMinor ?? unit * line.quantity),
    };
  });
  const amounts = [
    ['Items', money(order.subtotalMinor)],
    ['Delivery', money(order.deliveryFeeMinor)],
  ];
  if (order.includedVatMinor != null) amounts.push(['VAT included in total', money(order.includedVatMinor)]);
  amounts.push(['Order total', money(order.totalAmountMinor)]);
  return { title, meta, items, amounts };
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function documentHtml({ title, meta, items, amounts }) {
  const row = ([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`;
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>body{font:16px sans-serif;color:#173b30;padding:5%}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{padding:8px 0;border-bottom:1px solid #ddd;text-align:left}td{text-align:right}tr{break-inside:avoid}</style>
    <p>SellFastBuyFast</p><h1>${escapeHtml(title)}</h1><table>${meta.map(row).join('')}</table>
    <h2>Items</h2><table>${items.map(item => row([item.name + ' · ' + item.detail, item.amount])).join('')}</table>
    <table>${amounts.map(row).join('')}</table></html>`;
}
