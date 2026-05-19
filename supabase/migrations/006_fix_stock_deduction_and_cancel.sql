-- 0. Ensure order_id exists in inventory_logs
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS order_id UUID;

-- 1. Fix fn_deduct_stock to use SECURITY DEFINER and correct parameters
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
  
  -- Insert into inventory_logs 
  INSERT INTO inventory_logs 
    (variant_id, change_type, quantity_before, quantity_after, quantity_change, reason, performed_by, order_id)
  VALUES 
    (p_variant_id, 'order_deduction', v_current_qty, v_new_qty, -p_quantity, 'Checkout', p_user_id, p_order_id);

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 2. Update fn_cancel_order to RESTORE stock
CREATE OR REPLACE FUNCTION fn_cancel_order(p_order_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_item RECORD;
  v_current_qty INTEGER;
BEGIN
  -- First check if the order exists and is confirmed
  -- We ONLY update status here to avoid 'updated_at does not exist' errors
  UPDATE orders
  SET status = 'cancelled'
  WHERE id = p_order_id AND status = 'confirmed';

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  -- Restore stock for each item in the order
  FOR v_item IN (SELECT variant_id, quantity FROM order_items WHERE order_id = p_order_id)
  LOOP
    -- Update the inventory
    UPDATE inventory 
    SET quantity = quantity + v_item.quantity
    WHERE variant_id = v_item.variant_id
    RETURNING quantity INTO v_current_qty;

    -- Add a log for the restoration
    INSERT INTO inventory_logs 
      (variant_id, change_type, quantity_before, quantity_after, quantity_change, reason, order_id)
    VALUES 
      (v_item.variant_id, 'restock', v_current_qty - v_item.quantity, v_current_qty, v_item.quantity, 'Order Cancelled', p_order_id);
  END LOOP;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
