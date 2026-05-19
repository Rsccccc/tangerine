-- ============================================
-- TANGERINE E-COMMERCE INVENTORY SYSTEM
-- Run this entire file in Supabase SQL Editor
-- ============================================

-- Enable pgcrypto for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================
-- 1. USERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('owner', 'admin', 'user')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 2. PRODUCTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  category TEXT DEFAULT 'General',
  base_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 3. PRODUCT VARIANTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_name TEXT NOT NULL,
  size TEXT,
  color TEXT,
  sku TEXT UNIQUE,
  price_override NUMERIC(10,2),
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 4. INVENTORY TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID UNIQUE NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'in_stock' CHECK (status IN ('in_stock', 'low_stock', 'out_of_stock', 'pre_order')),
  restock_date TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 5. INVENTORY LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS inventory_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL CHECK (change_type IN ('restock', 'order_deduction', 'admin_edit', 'return', 'initial')),
  quantity_before INTEGER NOT NULL,
  quantity_after INTEGER NOT NULL,
  quantity_change INTEGER NOT NULL,
  reason TEXT,
  performed_by UUID REFERENCES users(id),
  order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 6. ORDERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  shipping_address TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 7. ORDER ITEMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 8. STOCK RESERVATIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS stock_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 minutes'),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 9. PROMOTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  discount_percent INTEGER CHECK (discount_percent >= 0 AND discount_percent <= 100),
  discount_amount NUMERIC(10,2),
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  banner_color TEXT DEFAULT '#FF8C42',
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_product_variants_product ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_variant ON inventory(variant_id);
CREATE INDEX IF NOT EXISTS idx_inventory_status ON inventory(status);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_variant ON inventory_logs(variant_id);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_created ON inventory_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_stock_reservations_variant ON stock_reservations(variant_id);
CREATE INDEX IF NOT EXISTS idx_stock_reservations_expires ON stock_reservations(expires_at);

-- ============================================
-- FUNCTION: Update inventory status automatically
-- ============================================
CREATE OR REPLACE FUNCTION fn_update_inventory_status()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.quantity = 0 THEN
    NEW.status := 'out_of_stock';
  ELSIF NEW.quantity <= NEW.low_stock_threshold THEN
    NEW.status := 'low_stock';
  ELSE
    NEW.status := 'in_stock';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_inventory_status ON inventory;
CREATE TRIGGER trg_update_inventory_status
  BEFORE UPDATE OF quantity ON inventory
  FOR EACH ROW
  EXECUTE FUNCTION fn_update_inventory_status();

-- ============================================
-- FUNCTION: Authenticate user
-- ============================================
CREATE OR REPLACE FUNCTION fn_authenticate(p_username TEXT, p_password TEXT)
RETURNS TABLE(
  id UUID,
  username TEXT,
  display_name TEXT,
  role TEXT,
  avatar_url TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT u.id, u.username, u.display_name, u.role, u.avatar_url
  FROM users u
  WHERE u.username = p_username
    AND u.password_hash = crypt(p_password, u.password_hash);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- FUNCTION: Register user
-- ============================================
CREATE OR REPLACE FUNCTION fn_register(p_username TEXT, p_password TEXT, p_display_name TEXT)
RETURNS TABLE(
  id UUID,
  username TEXT,
  display_name TEXT,
  role TEXT
) AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO users (username, password_hash, display_name, role)
  VALUES (p_username, crypt(p_password, gen_salt('bf')), p_display_name, 'user')
  RETURNING users.id INTO v_id;

  RETURN QUERY
  SELECT u.id, u.username, u.display_name, u.role
  FROM users u WHERE u.id = v_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- FUNCTION: Deduct stock (transactional, race-safe)
-- ============================================
CREATE OR REPLACE FUNCTION fn_deduct_stock(
  p_variant_id UUID,
  p_quantity INTEGER,
  p_order_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_current_qty INTEGER;
  v_new_qty INTEGER;
BEGIN
  -- Lock the row to prevent race conditions
  SELECT quantity INTO v_current_qty
  FROM inventory
  WHERE variant_id = p_variant_id
  FOR UPDATE;

  IF v_current_qty IS NULL THEN
    RAISE EXCEPTION 'Variant not found in inventory';
  END IF;

  IF v_current_qty < p_quantity THEN
    RETURN FALSE;
  END IF;

  v_new_qty := v_current_qty - p_quantity;

  UPDATE inventory SET quantity = v_new_qty WHERE variant_id = p_variant_id;

  INSERT INTO inventory_logs (variant_id, change_type, quantity_before, quantity_after, quantity_change, reason, performed_by, order_id)
  VALUES (p_variant_id, 'order_deduction', v_current_qty, v_new_qty, -p_quantity, 'Order placed', p_user_id, p_order_id);

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: Restock / Admin edit stock
-- ============================================
CREATE OR REPLACE FUNCTION fn_update_stock(
  p_variant_id UUID,
  p_new_quantity INTEGER,
  p_change_type TEXT,
  p_reason TEXT,
  p_user_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_current_qty INTEGER;
BEGIN
  SELECT quantity INTO v_current_qty
  FROM inventory
  WHERE variant_id = p_variant_id
  FOR UPDATE;

  IF v_current_qty IS NULL THEN
    RAISE EXCEPTION 'Variant not found in inventory';
  END IF;

  UPDATE inventory SET quantity = p_new_quantity WHERE variant_id = p_variant_id;

  INSERT INTO inventory_logs (variant_id, change_type, quantity_before, quantity_after, quantity_change, reason, performed_by)
  VALUES (p_variant_id, p_change_type, v_current_qty, p_new_quantity, p_new_quantity - v_current_qty, p_reason, p_user_id);

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: Update user role (owner only)
-- ============================================
CREATE OR REPLACE FUNCTION fn_update_user_role(p_owner_id UUID, p_target_user_id UUID, p_new_role TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_owner_role TEXT;
BEGIN
  SELECT role INTO v_owner_role FROM users WHERE id = p_owner_id;
  IF v_owner_role != 'owner' THEN
    RAISE EXCEPTION 'Only owner can change roles';
  END IF;

  UPDATE users SET role = p_new_role, updated_at = now() WHERE id = p_target_user_id;
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- SEED: Owner account
-- ============================================
INSERT INTO users (username, password_hash, display_name, role)
VALUES ('owner', crypt('owner123', gen_salt('bf')), 'Store Owner', 'owner')
ON CONFLICT (username) DO NOTHING;

-- ============================================
-- SEED: Sample promotions
-- ============================================
INSERT INTO promotions (title, description, discount_percent, banner_color, is_active, ends_at) VALUES
  ('Summer Sale! 50% OFF', 'Get 50% off on all furniture items this summer!', 50, '#FF6B35', true, now() + interval '30 days'),
  ('Free Shipping', 'Free shipping on orders over $100', NULL, '#4CAF50', true, now() + interval '60 days'),
  ('New Arrivals', 'Check out our latest collection of modern furniture', NULL, '#3498DB', true, now() + interval '90 days')
ON CONFLICT DO NOTHING;

-- ============================================
-- ENABLE REALTIME
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE inventory;
ALTER PUBLICATION supabase_realtime ADD TABLE inventory_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
