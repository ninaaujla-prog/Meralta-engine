-- Fix: allow trigger functions to see allowed_emails
-- The BEFORE INSERT trigger fires as an unauthed role, so the authenticated-only
-- RLS policy blocks the lookup, causing every signup to fail.

-- Drop RLS on allowed_emails — it's config data, not user data
ALTER TABLE allowed_emails DISABLE ROW LEVEL SECURITY;

-- Recreate trigger functions with explicit search_path so they always find
-- public tables regardless of the calling role's search_path setting
CREATE OR REPLACE FUNCTION check_email_whitelist()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_catalog
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.allowed_emails WHERE email = NEW.email
  ) THEN
    RAISE EXCEPTION 'Email % is not authorized for this application.', NEW.email;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_catalog
AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, display_name)
  SELECT NEW.id, NEW.email, ae.display_name
  FROM public.allowed_emails ae WHERE ae.email = NEW.email;
  RETURN NEW;
END;
$$;
