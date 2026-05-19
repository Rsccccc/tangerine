-- ============================================
-- Fix fn_update_stock to allow null user_id
-- and create a simple admin stock update function
-- ============================================

CREATE OR REPLACE FUNCTION fn_update_stock(
  p_variant_id UUID,
  p_new_quantity INTEGER,
  p_change_type TEXT,
  p_reason TEXT,
  p_user_id UUID DEFAULT NULL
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Simple direct admin stock update (bypasses RLS)
CREATE OR REPLACE FUNCTION fn_admin_set_stock(
  p_variant_id UUID,
  p_quantity INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
  v_inv_id UUID;
  v_status TEXT;
BEGIN
  v_status := CASE WHEN p_quantity <= 0 THEN 'out_of_stock' ELSE 'in_stock' END;

  SELECT id INTO v_inv_id FROM inventory WHERE variant_id = p_variant_id;

  IF v_inv_id IS NULL THEN
    INSERT INTO inventory (variant_id, quantity, low_stock_threshold, status)
    VALUES (p_variant_id, p_quantity, 5, v_status);
  ELSE
    UPDATE inventory SET quantity = p_quantity, status = v_status, updated_at = now()
    WHERE id = v_inv_id;
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
