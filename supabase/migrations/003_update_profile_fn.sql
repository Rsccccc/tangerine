-- Run this in your Supabase SQL Editor
-- Drops the old version (different signature) then recreates with current password verification

-- Drop any existing version (all overloads)
DROP FUNCTION IF EXISTS public.fn_update_profile(UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.fn_update_profile(UUID, TEXT, TEXT, TEXT, TEXT);

-- Recreate with current password verification
CREATE OR REPLACE FUNCTION fn_update_profile(
  p_user_id          UUID,
  p_display_name     TEXT,
  p_email            TEXT,
  p_current_password TEXT DEFAULT NULL,
  p_new_password     TEXT DEFAULT NULL
)
RETURNS TEXT AS $$
DECLARE
  v_hash_match BOOLEAN;
BEGIN
  -- Verify current password only when caller wants to change it
  IF p_new_password IS NOT NULL AND p_new_password != '' THEN
    SELECT (password_hash = crypt(p_current_password, password_hash))
    INTO v_hash_match
    FROM users
    WHERE id = p_user_id;

    IF v_hash_match IS NOT TRUE THEN
      RETURN 'wrong_password';
    END IF;
  END IF;

  UPDATE users
  SET
    display_name  = p_display_name,
    email         = COALESCE(NULLIF(p_email, ''), email),
    password_hash = CASE
      WHEN p_new_password IS NOT NULL AND p_new_password != ''
        THEN crypt(p_new_password, gen_salt('bf'))
      ELSE password_hash
    END
  WHERE id = p_user_id;

  RETURN 'ok';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
