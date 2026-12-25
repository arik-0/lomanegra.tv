-- ==============================================================================
-- MIGRACIÓN 005: SESIONES DE EMPAREJAMIENTO ANDROID TV (SERVERLESS-SAFE)
-- Opcional: Ejecutar en Supabase Dashboard -> SQL Editor cuando se migre
-- fuera del registro de sistema en matches.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.tv_pairing_sessions (
  code TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  match_title TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'authorized', 'rejected')),
  guest_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tv_pairing_expires_at
  ON public.tv_pairing_sessions (expires_at);

CREATE INDEX IF NOT EXISTS idx_tv_pairing_device_id
  ON public.tv_pairing_sessions (device_id);

ALTER TABLE public.tv_pairing_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role can manage tv pairing" ON public.tv_pairing_sessions;
CREATE POLICY "Service role can manage tv pairing"
  ON public.tv_pairing_sessions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
