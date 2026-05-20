-- ============================================
-- ADD USER RESTRICTION FIELDS
-- ============================================

-- Add restriction fields to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS is_restricted BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS restricted_until TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS restriction_reason TEXT;

-- ============================================
-- FUNCTION: Restrict User
-- ============================================
CREATE OR REPLACE FUNCTION fn_restrict_user(
  p_admin_id uuid,
  p_target_user_id uuid,
  p_restricted_until timestamptz,
  p_reason text
)
RETURNS TABLE (
  success boolean,
  message text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_admin_role text;
  v_target_role text;
BEGIN
  -- Get admin role
  SELECT role INTO v_admin_role FROM users WHERE id = p_admin_id;
  
  -- Get target user role
  SELECT role INTO v_target_role FROM users WHERE id = p_target_user_id;
  
  -- Check if admin exists
  IF v_admin_role IS NULL THEN
    RETURN QUERY SELECT false, 'Admin user not found';
    RETURN;
  END IF;
  
  -- Check if target exists
  IF v_target_role IS NULL THEN
    RETURN QUERY SELECT false, 'Target user not found';
    RETURN;
  END IF;
  
  -- Owner can restrict anyone except themselves
  IF v_admin_role = 'owner' THEN
    IF p_admin_id = p_target_user_id THEN
      RETURN QUERY SELECT false, 'Cannot restrict yourself';
      RETURN;
    END IF;
  -- Admin can only restrict regular users
  ELSIF v_admin_role = 'admin' THEN
    IF v_target_role != 'user' THEN
      RETURN QUERY SELECT false, 'Admins can only restrict regular users';
      RETURN;
    END IF;
  ELSE
    RETURN QUERY SELECT false, 'Only owners and admins can restrict users';
    RETURN;
  END IF;
  
  -- Apply restriction
  UPDATE users 
  SET 
    is_restricted = true,
    restricted_until = p_restricted_until,
    restriction_reason = p_reason,
    updated_at = now()
  WHERE id = p_target_user_id;
  
  RETURN QUERY SELECT true, 'User restricted successfully';
END;
$$;

-- ============================================
-- FUNCTION: Unrestrict User
-- ============================================
CREATE OR REPLACE FUNCTION fn_unrestrict_user(
  p_admin_id uuid,
  p_target_user_id uuid
)
RETURNS TABLE (
  success boolean,
  message text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_admin_role text;
  v_target_role text;
BEGIN
  -- Get admin role
  SELECT role INTO v_admin_role FROM users WHERE id = p_admin_id;
  
  -- Get target user role
  SELECT role INTO v_target_role FROM users WHERE id = p_target_user_id;
  
  -- Check permissions (same as restrict)
  IF v_admin_role = 'owner' THEN
    IF p_admin_id = p_target_user_id THEN
      RETURN QUERY SELECT false, 'Cannot unrestrict yourself';
      RETURN;
    END IF;
  ELSIF v_admin_role = 'admin' THEN
    IF v_target_role != 'user' THEN
      RETURN QUERY SELECT false, 'Admins can only unrestrict regular users';
      RETURN;
    END IF;
  ELSE
    RETURN QUERY SELECT false, 'Only owners and admins can unrestrict users';
    RETURN;
  END IF;
  
  -- Remove restriction
  UPDATE users 
  SET 
    is_restricted = false,
    restricted_until = NULL,
    restriction_reason = NULL,
    updated_at = now()
  WHERE id = p_target_user_id;
  
  RETURN QUERY SELECT true, 'User unrestricted successfully';
END;
$$;

-- ============================================
-- UPDATE AUTHENTICATE FUNCTION
-- ============================================
-- Drop the existing function first
DROP FUNCTION IF EXISTS fn_authenticate(text, text);

CREATE OR REPLACE FUNCTION fn_authenticate(
  p_identifier text,
  p_password text
)
RETURNS TABLE (
  id uuid,
  username character varying(50),
  email character varying(255),
  display_name character varying(100),
  role character varying(20),
  avatar_url text,
  phone text,
  address text,
  is_restricted boolean,
  restricted_until timestamptz,
  restriction_reason text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  -- Find user by username OR email and verify password
  SELECT u.id INTO v_user_id
  FROM public.users u
  WHERE (u.username = p_identifier OR u.email = p_identifier)
    AND u.password_hash = crypt(p_password, u.password_hash);
  
  -- If no user found, return empty
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;
  
  -- Return the user data (including restriction info)
  RETURN QUERY
  SELECT 
    u.id,
    u.username,
    u.email,
    u.display_name,
    u.role,
    u.avatar_url,
    u.phone,
    u.address,
    u.is_restricted,
    u.restricted_until,
    u.restriction_reason
  FROM public.users u
  WHERE u.id = v_user_id;
END;
$$;
