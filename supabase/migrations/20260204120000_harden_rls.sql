-- RLS Hardening & Fixes (Sprint A7)

-- ========================================================
-- 1. FIX SYSTEM_ERRORS (Logging & Privacy)
-- ========================================================

-- Drop the overly permissive "Allow all authenticated view"
DROP POLICY IF EXISTS "Allow all authenticated view" ON public.system_errors;
DROP POLICY IF EXISTS "Service Role can insert errors" ON public.system_errors;
-- Additional cleanup for potential stale policies
DROP POLICY IF EXISTS "Admins can view errors" ON public.system_errors;
DROP POLICY IF EXISTS "Admins_Select" ON public.system_errors;
DROP POLICY IF EXISTS "Service_Role_All" ON public.system_errors;
DROP POLICY IF EXISTS "Admins_Insert" ON public.system_errors;

-- Allow ANYONE (Anon + Auth) to log errors (essential for client-side logging)
CREATE POLICY "Everyone can insert system_errors"
ON public.system_errors FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Allow ONLY Admin to view errors
CREATE POLICY "Admins can view system_errors"
ON public.system_errors FOR SELECT
TO authenticated
USING (public.profile_role(auth.uid()) = 'admin');


-- ========================================================
-- 1.5 HELPER FUNCTION (Ensure Existence)
-- ========================================================

CREATE OR REPLACE FUNCTION public.profile_role(target_id uuid)
RETURNS text AS $$
DECLARE
  _role text;
BEGIN
  SELECT role INTO _role FROM public.profiles WHERE id = target_id;
  RETURN _role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ========================================================
-- 2. INVESTIGATE & FIX INTEGRITY_CHECKS (Internal Logic)
-- ========================================================

-- Ensure RLS is definitely enabled
ALTER TABLE public.integrity_checks ENABLE ROW LEVEL SECURITY;

-- Re-apply Admin Only policy (Drop first to be safe)
DROP POLICY IF EXISTS "Integrity checks read admin" ON public.integrity_checks;
DROP POLICY IF EXISTS "Integrity checks write admin" ON public.integrity_checks;

CREATE POLICY "Integrity checks read admin"
ON public.integrity_checks FOR SELECT
TO authenticated
USING (public.profile_role(auth.uid()) = 'admin');

CREATE POLICY "Integrity checks write admin"
ON public.integrity_checks FOR ALL
TO authenticated
USING (public.profile_role(auth.uid()) = 'admin');


-- ========================================================
-- 3. PROFILES (Sanity Check)
-- ========================================================

-- Users can read their own profile OR Admin can read all
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can read all profiles" ON public.profiles;

CREATE POLICY "Users can read own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Admins can read all profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (public.profile_role(auth.uid()) = 'admin');
