-- Row-level policies limit whose orders a client can read. Column grants
-- limit which fields the client can read, including when querying Supabase directly.
REVOKE SELECT ON public.orders, public.order_lines FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id, order_number, buyer_id, merchant_id, delivery_address, currency,
  subtotal_minor, delivery_fee_minor, total_amount_minor, included_vat_minor,
  delivery_vat_minor, status, payment_method, tracking_code, return_window_ends_at,
  merchant_name_at_checkout, created_at, updated_at
) ON public.orders TO authenticated;

GRANT SELECT (
  id, order_id, variant_id, product_title, variant_title, unit_price_minor,
  quantity, total_minor, vat_rate_bps, included_vat_minor, created_at
) ON public.order_lines TO authenticated;
