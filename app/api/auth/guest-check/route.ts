import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { setGuestSessionCookie } from '@/lib/guestSession';

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var globalGuestCheckRateLimit: Record<string, RateLimitRecord> | undefined;
}

const GUEST_CHECK_MAX_ATTEMPTS = 20;
const GUEST_CHECK_WINDOW_MS = 5 * 60 * 1000; // 5 minutos

function getClientIp(): string {
  try {
    const h = headers();
    const forwarded = h.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    return h.get('x-real-ip') || 'unknown_ip';
  } catch {
    return 'unknown_ip';
  }
}

function checkGuestRateLimit(ip: string): boolean {
  if (!globalThis.globalGuestCheckRateLimit) {
    globalThis.globalGuestCheckRateLimit = {};
  }
  const store = globalThis.globalGuestCheckRateLimit;
  const now = Date.now();
  const rec = store[ip];
  if (!rec || now > rec.resetAt) {
    store[ip] = { count: 1, resetAt: now + GUEST_CHECK_WINDOW_MS };
    return true;
  }
  if (rec.count >= GUEST_CHECK_MAX_ATTEMPTS) {
    return false;
  }
  rec.count += 1;
  return true;
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp();
    if (!checkGuestRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Demasiadas consultas. Espera unos minutos e intenta nuevamente.' },
        { status: 429 }
      );
    }

    const { email, matchId } = await req.json();

    if (!email || !matchId) {
      return NextResponse.json(
        { error: 'Email y matchId son requeridos.' },
        { status: 400 }
      );
    }

    const isValidUUID = (str?: string | null): boolean =>
      !!str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

    const cleanEmail = email.toLowerCase().trim();

    let purchase = null;

    // 1. Buscar compra específica para el matchId por guest_email (solo si matchId es UUID válido)
    if (isValidUUID(matchId)) {
      const { data: directPurchase } = await supabaseAdmin
        .from('purchases')
        .select('id, status, created_at, match_id')
        .eq('match_id', matchId)
        .ilike('guest_email', cleanEmail)
        .eq('status', 'approved')
        .limit(1)
        .maybeSingle();
      purchase = directPurchase;
    }

    // 2. Fallback: consultar tabla profiles directamente por correo electrónico
    if (!purchase && isValidUUID(matchId)) {
      try {
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('id')
          .ilike('email', cleanEmail)
          .maybeSingle();

        if (profile?.id) {
          const { data: userPurch } = await supabaseAdmin
            .from('purchases')
            .select('id, status, created_at, match_id')
            .eq('user_id', profile.id)
            .eq('match_id', matchId)
            .eq('status', 'approved')
            .limit(1)
            .maybeSingle();
          if (userPurch) purchase = userPurch;
        }
      } catch {}
    }

    if (!purchase) {
      return NextResponse.json(
        { hasAccess: false, message: 'No se encontró un pase aprobado con este correo.' },
        { status: 200 }
      );
    }

    const cookieStore = cookies();
    cookieStore.set('lomonegro_user_email', cleanEmail, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });
    setGuestSessionCookie(cookieStore, cleanEmail);

    return NextResponse.json({
      hasAccess: true,
      email: cleanEmail,
      purchaseId: purchase.id,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
