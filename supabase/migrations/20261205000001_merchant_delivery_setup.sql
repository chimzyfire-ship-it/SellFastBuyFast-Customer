-- Existing courier links remain valid until a merchant confirms new details.
ALTER TABLE public.delivery_pickups
  ALTER COLUMN address_code DROP NOT NULL,
  ADD COLUMN details jsonb,
  ADD COLUMN version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  ADD CONSTRAINT delivery_pickup_has_origin CHECK (details IS NOT NULL OR address_code IS NOT NULL);
