import { createClient } from '@supabase/supabase-js';

if (
  typeof process !== 'undefined' &&
  process.env.NODE_ENV === 'development' &&
  process.env.ALLOW_INSECURE_LOCAL_TLS === '1'
) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const rawServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const url =
  rawUrl && !rawUrl.includes('placeholder') ? rawUrl : 'https://placeholder.supabase.co';

const serviceKey = rawServiceKey && rawServiceKey.trim().length > 0 ? rawServiceKey.trim() : 'placeholder-service-key';

if (
  typeof process !== 'undefined' &&
  process.env.NODE_ENV === 'production' &&
  process.env.NEXT_PHASE !== 'phase-production-build' &&
  (!rawUrl || rawUrl.includes('placeholder') || !rawServiceKey)
) {
  console.error(
    '[supabaseAdmin] Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.'
  );
}

export const supabaseAdmin = createClient(url, serviceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
