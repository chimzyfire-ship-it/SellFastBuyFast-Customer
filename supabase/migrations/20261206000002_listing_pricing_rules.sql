CREATE TABLE listing_pricing_rules (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  merchant_id uuid REFERENCES merchants(id),
  category_id uuid REFERENCES categories(id),
  product_id uuid REFERENCES products(id),
  commission_bps integer CHECK (commission_bps BETWEEN 0 AND 10000),
  delivery_vat_bps integer CHECK (delivery_vat_bps BETWEEN 0 AND 10000),
  commission_vat_bps integer CHECK (commission_vat_bps BETWEEN 0 AND 10000),
  treatment text CHECK (treatment IN ('taxable','zero-rated','exempt','review')),
  goods_vat_bps integer CHECK (goods_vat_bps BETWEEN 0 AND 10000),
  effective_at timestamptz NOT NULL,
  created_by uuid NOT NULL REFERENCES profiles(id),
  reason text NOT NULL,
  CHECK ((merchant_id IS NULL AND category_id IS NULL AND product_id IS NULL AND commission_bps IS NOT NULL AND delivery_vat_bps IS NOT NULL AND commission_vat_bps IS NOT NULL AND treatment IS NULL)
      OR (merchant_id IS NOT NULL AND category_id IS NOT NULL AND treatment IS NOT NULL AND delivery_vat_bps IS NULL AND commission_vat_bps IS NULL)),
  CHECK (CASE WHEN treatment='taxable' THEN goods_vat_bps IS NOT NULL AND goods_vat_bps>0
              WHEN treatment IN ('zero-rated','exempt') THEN goods_vat_bps IS NOT NULL AND goods_vat_bps=0
              ELSE goods_vat_bps IS NULL END)
);
CREATE INDEX listing_pricing_rules_scope ON listing_pricing_rules(merchant_id, category_id, product_id, effective_at DESC, id DESC);
ALTER TABLE listing_pricing_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON listing_pricing_rules FROM PUBLIC, anon, authenticated;
ALTER TABLE order_lines ADD COLUMN pricing_rule_version text, ADD COLUMN vat_treatment text;

-- A legacy item-specific classification was reviewed in its original category.
CREATE FUNCTION invalidate_legacy_product_vat() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  DELETE FROM product_vat_rates WHERE product_id = NEW.id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER product_category_vat_changed AFTER UPDATE OF category_id ON products
FOR EACH ROW WHEN (OLD.category_id IS DISTINCT FROM NEW.category_id)
EXECUTE FUNCTION invalidate_legacy_product_vat();
