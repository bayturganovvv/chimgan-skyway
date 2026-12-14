-- ============================================================================
-- Chimgan Skyway — Multi-Role Supabase Schema, RLS & Security Constraints
-- Roles: customer | vendor | admin
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles table (Users, Vendors, Admins)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  birth_date date,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'vendor', 'admin')),

  -- Vendor-specific onboarding, approval, subscription & moderation
  vendor_status text NOT NULL DEFAULT 'none' CHECK (
    vendor_status IN ('none', 'pending', 'approved', 'blocked')
  ),
  vendor_category text NOT NULL DEFAULT '',
  vendor_bio text NOT NULL DEFAULT '',
  activation_code text,
  subscription_paid boolean NOT NULL DEFAULT false,
  subscription_expires_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_email_safe CHECK (
    email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    AND email !~ '[<>''";\\]'
  ),
  CONSTRAINT profiles_text_safe CHECK (
    full_name !~ '[<>''";\\]'
    AND phone !~ '[<>''";\\]'
    AND vendor_bio !~ '[<>''";\\]'
  )
);

-- Safe migrations if profiles table already existed from an earlier version
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS birth_date date;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS vendor_status text NOT NULL DEFAULT 'none';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS vendor_category text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS vendor_bio text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS activation_code text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_paid boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_expires_at timestamptz;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text NOT NULL DEFAULT '';

-- 2. Ticket Types (Managed by Admin: Standart, VIP, Oilaviy byudjet, etc.)
CREATE TABLE IF NOT EXISTS public.ticket_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9_-]{2,32}$'),
  ico text NOT NULL DEFAULT '🚡',
  name_uz text NOT NULL,
  name_en text NOT NULL,
  name_ru text NOT NULL,
  desc_uz text NOT NULL DEFAULT '',
  desc_en text NOT NULL DEFAULT '',
  desc_ru text NOT NULL DEFAULT '',
  price_uzs bigint NOT NULL CHECK (price_uzs >= 1000 AND price_uzs <= 100000000),
  icon_image text NOT NULL DEFAULT '',
  bg_image text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ticket_types ADD COLUMN IF NOT EXISTS icon_image text NOT NULL DEFAULT '';
ALTER TABLE public.ticket_types ADD COLUMN IF NOT EXISTS bg_image text NOT NULL DEFAULT '';

-- 3. Vendor Rental Items (Published by approved & subscribed vendors)
CREATE TABLE IF NOT EXISTS public.rental_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title_uz text NOT NULL,
  title_en text NOT NULL,
  title_ru text NOT NULL,
  category text NOT NULL CHECK (category IN ('ski', 'snowboard', 'clothing', 'instructor', 'other')),
  price_uzs bigint NOT NULL CHECK (price_uzs >= 1000 AND price_uzs <= 100000000),
  sizes text[] NOT NULL DEFAULT ARRAY['S', 'M', 'L', 'XL'],
  image_url text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rental_items_safe CHECK (
    title_uz !~ '[<>''";\\]'
    AND title_en !~ '[<>''";\\]'
    AND title_ru !~ '[<>''";\\]'
    AND image_url !~* '(javascript:|<script)'
  )
);

CREATE INDEX IF NOT EXISTS idx_rental_items_vendor ON public.rental_items(vendor_id);

-- 4. Orders (Tickets, Rentals, QR passes & Geolocation tracking)
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  vendor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  items jsonb NOT NULL,
  total_uzs bigint NOT NULL CHECK (total_uzs > 0 AND total_uzs <= 500000000),
  visit_date date NOT NULL,
  qr_token text NOT NULL UNIQUE,
  payment_method text NOT NULL DEFAULT 'Click' CHECK (
    payment_method IN ('Click', 'Payme', 'Uzcard / Humo', 'Visa / Mastercard', 'Cash')
  ),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'paid', 'used', 'cancelled')
  ),
  customer_lat double precision,
  customer_lng double precision,
  location_updated_at timestamptz,
  rental_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_items_array CHECK (
    jsonb_typeof(items) = 'array' AND jsonb_array_length(items) BETWEEN 1 AND 50
  ),
  CONSTRAINT orders_qr_token_safe CHECK (
    qr_token ~ '^[A-Za-z0-9-]{6,64}$'
  ),
  CONSTRAINT orders_items_no_xss_sqli CHECK (
    items::text !~* '(<script|</script|javascript:|onerror=|onload=|<|>|;|--|/\*|\*/)'
  )
);

-- Safe migrations if orders table already existed from an earlier version
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS vendor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_lat double precision;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_lng double precision;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS location_updated_at timestamptz;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS rental_expires_at timestamptz;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS gross_amount bigint NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS platform_fee_uzs bigint NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS partner_net_uzs bigint NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS gateway_mode text NOT NULL DEFAULT 'sandbox';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_provider_ref text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS paid_at timestamptz;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_gateway_mode_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_gateway_mode_check CHECK (
  gateway_mode IN ('sandbox', 'live')
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_vendor_id ON public.orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
-- High-scale composite indexes (10,000+ concurrent bookings & slot lookups)
CREATE INDEX IF NOT EXISTS idx_orders_visit_status ON public.orders(visit_date, status);
CREATE INDEX IF NOT EXISTS idx_orders_status_paid_at ON public.orders(status, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_qr_token_status ON public.orders(qr_token, status);
CREATE INDEX IF NOT EXISTS idx_rental_items_active_cat ON public.rental_items(is_active, category);
CREATE INDEX IF NOT EXISTS idx_profiles_role_vendor ON public.profiles(role, vendor_status, subscription_paid);

-- 5. Vendor Subscription Payments ($3.98 / month or Cash pending admin allow)
CREATE TABLE IF NOT EXISTS public.vendor_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_usd numeric(6,2) NOT NULL DEFAULT 3.98 CHECK (amount_usd = 3.98),
  payment_method text NOT NULL CHECK (
    payment_method IN ('Click', 'Payme', 'Uzcard / Humo', 'Visa / Mastercard', 'Cash')
  ),
  qr_ref text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'paid', 'cash_pending', 'approved', 'rejected')
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Validation & Authoritative 93%/7% Revenue Split Trigger on Orders
CREATE OR REPLACE FUNCTION public.validate_order_payload()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  elem jsonb;
  v_qty int;
  v_price bigint;
  v_fee bigint;
BEGIN
  FOR elem IN SELECT * FROM jsonb_array_elements(NEW.items)
  LOOP
    IF jsonb_typeof(elem) <> 'object' THEN
      RAISE EXCEPTION 'Each order item must be a JSON object';
    END IF;
    IF COALESCE(elem->>'key', '') !~ '^[A-Za-z0-9:_-]{1,64}$' THEN
      RAISE EXCEPTION 'Invalid item key';
    END IF;
    v_qty := (elem->>'qty')::int;
    v_price := (elem->>'price')::bigint;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;
    IF v_price IS NULL OR v_price < 0 OR v_price > 100000000 THEN
      RAISE EXCEPTION 'Invalid item price';
    END IF;
  END LOOP;

  -- Enforce authoritative server-side 93% Partner / 7% Platform split
  NEW.gross_amount := NEW.total_uzs;
  v_fee := ROUND(NEW.total_uzs * 0.07)::bigint;
  NEW.platform_fee_uzs := v_fee;
  NEW.partner_net_uzs := NEW.total_uzs - v_fee;

  IF NEW.status = 'paid' AND NEW.paid_at IS NULL THEN
    NEW.paid_at := now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_order_payload ON public.orders;
CREATE TRIGGER trg_validate_order_payload
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_order_payload();

-- 7. Auto-create Profile on auth.users Signup (Email, OTP, Google & LinkedIn OAuth)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta_role text := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');
  safe_role text := CASE WHEN meta_role = 'vendor' THEN 'vendor' ELSE 'customer' END;
  safe_vendor_status text := CASE WHEN safe_role = 'vendor' THEN 'pending' ELSE 'none' END;
  oauth_name text := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'name', ''),
    NULLIF(
      TRIM(
        CONCAT(
          COALESCE(NEW.raw_user_meta_data->>'given_name', ''),
          ' ',
          COALESCE(NEW.raw_user_meta_data->>'family_name', '')
        )
      ),
      ''
    ),
    ''
  );
  oauth_avatar text := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''),
    NULLIF(NEW.raw_user_meta_data->>'picture', ''),
    ''
  );
BEGIN
  INSERT INTO public.profiles (
    id, email, full_name, phone, birth_date, avatar_url, role, vendor_status, vendor_category, vendor_bio
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    oauth_name,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    NULLIF(NEW.raw_user_meta_data->>'birth_date', '')::date,
    oauth_avatar,
    safe_role,
    safe_vendor_status,
    COALESCE(NEW.raw_user_meta_data->>'vendor_category', ''),
    COALESCE(NEW.raw_user_meta_data->>'vendor_bio', '')
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name),
    avatar_url = COALESCE(NULLIF(public.profiles.avatar_url, ''), EXCLUDED.avatar_url);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 8. Role Helpers (SECURITY DEFINER to prevent RLS recursion)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_vendor(vid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = vid
      AND role = 'vendor'
      AND vendor_status = 'approved'
      AND subscription_paid = true
  );
$$;

-- 9. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_payments ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin() OR (role = 'vendor' AND vendor_status = 'approved'));

DROP POLICY IF EXISTS "profiles_insert" ON public.profiles;
CREATE POLICY "profiles_insert" ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role IN ('customer', 'vendor'));

DROP POLICY IF EXISTS "profiles_update" ON public.profiles;
CREATE POLICY "profiles_update" ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (auth.uid() = id AND role IN ('customer', 'vendor'))
  );

-- Ticket Types Policies
DROP POLICY IF EXISTS "ticket_types_select_all" ON public.ticket_types;
CREATE POLICY "ticket_types_select_all" ON public.ticket_types FOR SELECT
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "ticket_types_admin_all" ON public.ticket_types;
CREATE POLICY "ticket_types_admin_all" ON public.ticket_types FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Rental Items Policies (Hide blocked/unsubscribed vendors from customers)
DROP POLICY IF EXISTS "rental_items_select" ON public.rental_items;
CREATE POLICY "rental_items_select" ON public.rental_items FOR SELECT
  USING (
    public.is_admin()
    OR auth.uid() = vendor_id
    OR (is_active = true AND public.is_active_vendor(vendor_id))
  );

DROP POLICY IF EXISTS "rental_items_vendor_manage" ON public.rental_items;
CREATE POLICY "rental_items_vendor_manage" ON public.rental_items FOR ALL
  USING (auth.uid() = vendor_id AND public.is_active_vendor(vendor_id) OR public.is_admin())
  WITH CHECK ((auth.uid() = vendor_id AND public.is_active_vendor(vendor_id)) OR public.is_admin());

-- Orders Policies (Pending first; webhook/RPC moves pending -> paid)
DROP POLICY IF EXISTS "orders_select" ON public.orders;
CREATE POLICY "orders_select" ON public.orders FOR SELECT
  USING (auth.uid() = user_id OR auth.uid() = vendor_id OR public.is_admin());

DROP POLICY IF EXISTS "orders_insert" ON public.orders;
CREATE POLICY "orders_insert" ON public.orders FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "orders_update" ON public.orders;
CREATE POLICY "orders_update" ON public.orders FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (auth.uid() = user_id AND status IN ('pending', 'paid', 'cancelled'))
  );

-- 9B. Atomic Payment Confirmation & Turnstile Consumption RPCs
CREATE OR REPLACE FUNCTION public.confirm_order_payment(
  p_qr_token text,
  p_provider_ref text DEFAULT NULL,
  p_gateway_mode text DEFAULT 'sandbox'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.orders%ROWTYPE;
BEGIN
  UPDATE public.orders
  SET
    status = 'paid',
    payment_provider_ref = COALESCE(NULLIF(TRIM(p_provider_ref), ''), payment_provider_ref),
    gateway_mode = CASE WHEN p_gateway_mode IN ('sandbox', 'live') THEN p_gateway_mode ELSE gateway_mode END,
    paid_at = COALESCE(paid_at, now())
  WHERE qr_token = p_qr_token
    AND status = 'pending'
    AND (auth.uid() = user_id OR public.is_admin() OR auth.role() = 'service_role')
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    SELECT * INTO v_row FROM public.orders WHERE qr_token = p_qr_token LIMIT 1;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'NOT_FOUND');
    END IF;
    RETURN jsonb_build_object('ok', false, 'reason', 'INVALID_STATE', 'status', v_row.status);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'qr_token', v_row.qr_token,
    'status', v_row.status,
    'gross_amount', v_row.gross_amount,
    'platform_fee_uzs', v_row.platform_fee_uzs,
    'partner_net_uzs', v_row.partner_net_uzs,
    'paid_at', v_row.paid_at
  );
END;
$$;

-- Atomic paid -> used transition for Turnstile / SKUD & Cashier Scanner
CREATE OR REPLACE FUNCTION public.verify_and_consume_ticket(p_qr_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.orders%ROWTYPE;
BEGIN
  IF NOT (public.is_admin() OR auth.role() = 'service_role') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'FORBIDDEN');
  END IF;

  UPDATE public.orders
  SET status = 'used'
  WHERE qr_token = p_qr_token
    AND status = 'paid'
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    SELECT * INTO v_row FROM public.orders WHERE qr_token = p_qr_token LIMIT 1;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'NOT_FOUND');
    END IF;
    RETURN jsonb_build_object('ok', false, 'reason', 'NOT_PAID_OR_USED', 'status', v_row.status);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'qr_token', v_row.qr_token,
    'status', v_row.status,
    'visit_date', v_row.visit_date,
    'gross_amount', v_row.gross_amount
  );
END;
$$;

-- Vendor Payments Policies
DROP POLICY IF EXISTS "vendor_payments_select" ON public.vendor_payments;
CREATE POLICY "vendor_payments_select" ON public.vendor_payments FOR SELECT
  USING (auth.uid() = vendor_id OR public.is_admin());

DROP POLICY IF EXISTS "vendor_payments_insert" ON public.vendor_payments;
CREATE POLICY "vendor_payments_insert" ON public.vendor_payments FOR INSERT
  WITH CHECK (auth.uid() = vendor_id);

DROP POLICY IF EXISTS "vendor_payments_update_admin" ON public.vendor_payments;
CREATE POLICY "vendor_payments_update_admin" ON public.vendor_payments FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 10. ADMIN PROMOTION HELPER & SCHEMA CACHE RELOAD
-- First create/register your admin user via Supabase Auth -> Users (never hardcode passwords),
-- then run this query in Supabase SQL Editor to grant admin privileges:
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@yourdomain.uz';
-- ============================================================================
NOTIFY pgrst, 'reload schema';
