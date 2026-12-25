import crypto from 'crypto';

export const GUEST_SESSION_COOKIE = 'lomonegro_guest_session';
const DEFAULT_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 días

function getGuestSessionSecret(): string {
  return (
    process.env.GUEST_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ADMIN_PASSWORD_HASH ||
    ''
  ).trim();
}

/**
 * Crea un token firmado HMAC-SHA256 para identificar de forma segura la sesión de un comprador/invitado.
 * Formato: g1.<base64url(email)>.<expMs>.<hmacHex>
 */
export function createGuestSessionToken(
  email: string,
  ttlMs: number = DEFAULT_TTL_MS
): string {
  const secret = getGuestSessionSecret();
  if (!secret) {
    throw new Error('No hay secreto configurado en el servidor para firmar sesiones de invitado.');
  }
  const cleanEmail = email.toLowerCase().trim();
  const encodedEmail = Buffer.from(cleanEmail, 'utf8').toString('base64url');
  const expMs = Date.now() + ttlMs;
  const payload = `g1.${encodedEmail}.${expMs}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

/**
 * Verifica el token de sesión de invitado. Retorna el email normalizado si es válido y no expiró, o null.
 */
export function verifyGuestSessionToken(token?: string | null): string | null {
  if (!token) return null;
  const secret = getGuestSessionSecret();
  if (!secret) return null;

  try {
    const parts = token.split('.');
    if (parts.length !== 4) return null;
    const [version, encodedEmail, expStr, providedSig] = parts;
    if (version !== 'g1' || !encodedEmail || !expStr || !providedSig) return null;
    if (!/^\d+$/.test(expStr)) return null;

    const expMs = Number(expStr);
    if (!Number.isFinite(expMs) || Date.now() >= expMs) return null;

    const payload = `${version}.${encodedEmail}.${expStr}`;
    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    const a = Buffer.from(providedSig, 'hex');
    const b = Buffer.from(expectedSig, 'hex');
    if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const email = Buffer.from(encodedEmail, 'base64url').toString('utf8').toLowerCase().trim();
    return email && email.includes('@') ? email : null;
  } catch {
    return null;
  }
}

/**
 * Establece la cookie firmada httpOnly con la sesión del comprador/invitado.
 */
export function setGuestSessionCookie(
  cookieStore: { set: (name: string, value: string, options: Record<string, any>) => void },
  email: string,
  ttlMs: number = DEFAULT_TTL_MS
): void {
  try {
    const token = createGuestSessionToken(email, ttlMs);
    cookieStore.set(GUEST_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: Math.floor(ttlMs / 1000),
      path: '/',
    });
  } catch (err) {
    console.warn('[guestSession] No se pudo firmar la cookie de sesión de invitado:', err);
  }
}
