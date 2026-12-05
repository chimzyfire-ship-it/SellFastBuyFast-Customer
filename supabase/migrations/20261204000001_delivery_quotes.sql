-- Operations links participating merchants to a verified Shipbubble pickup
-- address and supported catalogue categories to the provider's package classes.
CREATE TABLE public.delivery_pickups (
  merchant_id uuid PRIMARY KEY REFERENCES public.merchants(id) ON DELETE CASCADE,
  address_code integer NOT NULL CHECK (address_code > 0)
);
CREATE TABLE public.delivery_package_categories (
  category_id uuid PRIMARY KEY REFERENCES public.categories(id) ON DELETE CASCADE,
  provider_category_id integer NOT NULL CHECK (provider_category_id > 0)
);
ALTER TABLE public.delivery_pickups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_package_categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_pickups, public.delivery_package_categories FROM anon, authenticated;

CREATE TABLE public.delivery_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  input_hash text NOT NULL,
  subtotal_minor bigint NOT NULL CHECK (subtotal_minor >= 0),
  fee_minor bigint NOT NULL CHECK (fee_minor >= 0),
  request_token text NOT NULL,
  courier_id text NOT NULL,
  service_code text NOT NULL,
  courier_name text NOT NULL,
  delivery_eta text,
  expires_at timestamptz NOT NULL,
  order_id uuid UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE
);
ALTER TABLE public.delivery_quotes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_quotes FROM anon, authenticated;
CREATE INDEX delivery_quotes_unused_expiry ON public.delivery_quotes(expires_at) WHERE order_id IS NULL;
