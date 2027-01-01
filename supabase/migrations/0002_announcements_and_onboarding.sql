-- Migration 0002: Floors, Invite Codes, KYC Docs, Announcements & Read Receipts

ALTER TABLE public.units ADD COLUMN IF NOT EXISTS floor TEXT;
ALTER TABLE public.leases ADD COLUMN IF NOT EXISTS invite_code TEXT UNIQUE;
ALTER TABLE public.leases ADD COLUMN IF NOT EXISTS kyc_doc_url TEXT;

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('all_properties', 'property', 'floor', 'unit')),
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE,
  floor TEXT,
  unit_id UUID REFERENCES public.units(id) ON DELETE CASCADE,
  target_label TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  recipient_tenant_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.announcement_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (announcement_id, tenant_id)
);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Landlords manage own announcements" ON public.announcements
  FOR ALL USING (author_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

CREATE POLICY "Tenants view targeted announcements" ON public.announcements
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid() AND p.id = ANY(recipient_tenant_ids)
    )
  );

CREATE POLICY "Read receipts visible to author and reader" ON public.announcement_reads
  FOR ALL USING (
    tenant_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    OR announcement_id IN (
      SELECT a.id FROM public.announcements a
      JOIN public.profiles pr ON pr.id = a.author_id
      WHERE pr.user_id = auth.uid()
    )
  );
