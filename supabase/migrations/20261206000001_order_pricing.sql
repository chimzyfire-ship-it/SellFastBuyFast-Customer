-- Finance assigns rates after classification. An absent row means unclassified.
CREATE TABLE product_vat_rates (
  product_id uuid PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  rate_bps integer NOT NULL CHECK (rate_bps BETWEEN 0 AND 10000)
);
ALTER TABLE product_vat_rates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON product_vat_rates FROM PUBLIC, anon, authenticated;

-- Historic orders keep NULL for amounts and rules never recorded.
ALTER TABLE orders
  ADD COLUMN pricing_policy_version text,
  ADD COLUMN merchant_name_at_checkout text,
  ADD COLUMN included_vat_minor bigint CHECK (included_vat_minor BETWEEN 0 AND total_amount_minor),
  ADD COLUMN delivery_vat_rate_bps integer CHECK (delivery_vat_rate_bps BETWEEN 0 AND 10000),
  ADD COLUMN delivery_vat_minor bigint CHECK (delivery_vat_minor BETWEEN 0 AND delivery_fee_minor),
  ADD COLUMN commission_vat_rate_bps integer CHECK (commission_vat_rate_bps BETWEEN 0 AND 10000),
  ADD COLUMN commission_vat_minor bigint CHECK (commission_vat_minor BETWEEN 0 AND platform_commission_minor);
ALTER TABLE order_lines
  ADD COLUMN commission_rate_bps integer CHECK (commission_rate_bps BETWEEN 0 AND 10000),
  ADD COLUMN vat_rate_bps integer CHECK (vat_rate_bps BETWEEN 0 AND 10000),
  ADD COLUMN included_vat_minor bigint CHECK (included_vat_minor BETWEEN 0 AND total_minor);
ALTER TABLE order_lines ADD COLUMN category_id_at_checkout uuid;
INSERT INTO ledger_accounts (account_code, account_name, account_type, currency) VALUES
  ('2041', 'Courier Collections Payable', 'liability', 'NGN'),
  ('2042', 'VAT Payable on Marketplace Commission', 'liability', 'NGN');
CREATE INDEX payment_attempts_successful_order ON payment_attempts(order_id, updated_at, id)
  WHERE status='successful';
