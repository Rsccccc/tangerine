-- ============================================================
-- 004: Add discount_percent to products & product_variants
-- ============================================================

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS discount_percent INTEGER DEFAULT 0
    CHECK (discount_percent >= 0 AND discount_percent <= 100);

ALTER TABLE product_variants
  ADD COLUMN IF NOT EXISTS discount_percent INTEGER DEFAULT 0
    CHECK (discount_percent >= 0 AND discount_percent <= 100);
