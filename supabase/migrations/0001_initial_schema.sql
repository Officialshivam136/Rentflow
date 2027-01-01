-- RentFlow MVP Initial Schema & Row-Level Security Policies
-- All currency amounts are stored as BIGINT in integer paise (1 INR = 100 paise).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('landlord', 'tenant')),
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Properties
CREATE TABLE IF NOT EXISTS public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  property_type TEXT NOT NULL CHECK (property_type IN ('apartment', 'house', 'pg', 'room', 'commercial')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Units
CREATE TABLE IF NOT EXISTS public.units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  occupancy_type TEXT NOT NULL DEFAULT 'entire_unit',
  status TEXT NOT NULL DEFAULT 'vacant' CHECK (status IN ('vacant', 'occupied', 'maintenance')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Leases
CREATE TABLE IF NOT EXISTS public.leases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  invite_contact TEXT,
  invite_token TEXT UNIQUE,
  rent_amount BIGINT NOT NULL CHECK (rent_amount >= 0),
  deposit BIGINT NOT NULL DEFAULT 0 CHECK (deposit >= 0),
  due_day INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 28),
  late_fee_policy TEXT,
  included_utilities TEXT[] NOT NULL DEFAULT '{}',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  notice_days INTEGER NOT NULL DEFAULT 30 CHECK (notice_days >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending_invite', 'active', 'ended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Billing Cycles
CREATE TABLE IF NOT EXISTS public.billing_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id UUID NOT NULL REFERENCES public.leases(id) ON DELETE CASCADE,
  period TEXT NOT NULL, -- e.g. '2027-01'
  subtotal BIGINT NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  total BIGINT NOT NULL DEFAULT 0 CHECK (total >= 0),
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft', 'pending', 'paid', 'overdue', 'disputed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (lease_id, period)
);

-- 6. Charges
CREATE TABLE IF NOT EXISTS public.charges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id UUID NOT NULL REFERENCES public.billing_cycles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('rent', 'electricity', 'water', 'maintenance', 'parking', 'gas', 'other')),
  description TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount >= 0),
  proof_url TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'waived', 'disputed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Meter Readings
CREATE TABLE IF NOT EXISTS public.meter_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id UUID NOT NULL REFERENCES public.leases(id) ON DELETE CASCADE,
  cycle_id UUID REFERENCES public.billing_cycles(id) ON DELETE SET NULL,
  previous INTEGER NOT NULL CHECK (previous >= 0),
  current INTEGER NOT NULL CHECK (current >= previous),
  units INTEGER GENERATED ALWAYS AS (current - previous) STORED,
  rate BIGINT NOT NULL CHECK (rate >= 0), -- paise per unit
  fixed_charge BIGINT NOT NULL DEFAULT 0 CHECK (fixed_charge >= 0),
  bill_amount BIGINT NOT NULL CHECK (bill_amount >= 0),
  proof_url TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Payments
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id UUID NOT NULL REFERENCES public.billing_cycles(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('upi', 'bank_transfer', 'cash', 'other')),
  reference TEXT,
  proof_url TEXT,
  note TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected', 'disputed')),
  recorded_by UUID NOT NULL REFERENCES public.profiles(id),
  verified_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Documents
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id UUID NOT NULL REFERENCES public.leases(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id),
  category TEXT NOT NULL CHECK (category IN ('agreement', 'id_proof', 'receipt', 'notice', 'other')),
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'shared' CHECK (visibility IN ('shared', 'private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Maintenance Requests
CREATE TABLE IF NOT EXISTS public.requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id UUID NOT NULL REFERENCES public.leases(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'plumbing',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'bill', 'payment', 'reminder', 'request')),
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id UUID REFERENCES public.leases(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row-Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meter_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Basic RLS Policies (Profiles, Properties, Leases, Documents)
CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Landlords manage own properties" ON public.properties
  FOR ALL USING (
    owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "Lease participants view leases" ON public.leases
  FOR SELECT USING (
    tenant_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    OR unit_id IN (
      SELECT u.id FROM public.units u
      JOIN public.properties p ON p.id = u.property_id
      JOIN public.profiles pr ON pr.id = p.owner_id
      WHERE pr.user_id = auth.uid()
    )
  );

CREATE POLICY "Role-based document visibility" ON public.documents
  FOR SELECT USING (
    (visibility = 'shared' AND lease_id IN (
      SELECT l.id FROM public.leases l
      LEFT JOIN public.units u ON u.id = l.unit_id
      LEFT JOIN public.properties p ON p.id = u.property_id
      WHERE l.tenant_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
         OR p.owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    ))
    OR uploaded_by IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "Users view own notifications" ON public.notifications
  FOR ALL USING (
    user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );
