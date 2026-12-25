import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

if (
  typeof process !== 'undefined' &&
  process.env.NODE_ENV === 'development' &&
  process.env.ALLOW_INSECURE_LOCAL_TLS === '1'
) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

export function createServerSupabaseClient() {
  const cookieStore = cookies();

  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const url =
    rawUrl && !rawUrl.includes('placeholder') ? rawUrl : 'https://placeholder.supabase.co';

  const key =
    rawKey && !rawKey.includes('placeholder') ? rawKey : 'placeholder-anon-key';

  if (
    typeof process !== 'undefined' &&
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PHASE !== 'phase-production-build' &&
    (!rawUrl || rawUrl.includes('placeholder') || !rawKey || rawKey.includes('placeholder'))
  ) {
    console.error(
      '[createServerSupabaseClient] Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en las variables de entorno.'
    );
  }

  return createServerClient(url, key, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value, ...options });
        } catch {
          // El método `set` fallará silenciosamente si es llamado desde un Server Component
        }
      },
      remove(name: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value: '', ...options });
        } catch {
          // El método `remove` fallará silenciosamente si es llamado desde un Server Component
        }
      },
    },
  });
}
