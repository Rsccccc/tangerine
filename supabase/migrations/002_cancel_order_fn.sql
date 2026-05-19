-- Run this in your Supabase SQL Editor
-- Adds a cancel order function that bypasses RLS using SECURITY DEFINER

CREATE OR REPLACE FUNCTION fn_cancel_order(p_order_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE orders
  SET status = 'cancelled', updated_at = now()
  WHERE id = p_order_id AND status = 'confirmed';
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
