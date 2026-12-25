import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const url =
    rawUrl && !rawUrl.includes('placeholder') ? rawUrl : 'https://placeholder.supabase.co';

  const key =
    rawKey && !rawKey.includes('placeholder') ? rawKey : 'placeholder-anon-key';

  return createBrowserClient(url, key);
}
