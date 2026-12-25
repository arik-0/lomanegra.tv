import crypto from 'crypto';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 días

/**
 * Hash seguro con algoritmo PBKDF2 SHA-512 (100.000 iteraciones) y salt aleatorio de 16 bytes.
 * Formato resultante: salt:hash_hex
 */
export function hashPassword(password: string, customSalt?: string): string {
  const salt = customSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verifica una contraseña candidata contra un hash PBKDF2 utilizando comparación segura contra ataques de temporización.
 */
export function verifyPassword(candidate: string, storedHash: string): boolean {
  try {
    if (!candidate || !storedHash) return false;
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, expectedHash] = parts;
    if (!salt || !expectedHash) return false;

    const candidateHash = crypto.pbkdf2Sync(candidate, salt, 100000, 64, 'sha512').toString('hex');

    const candidateBuffer = Buffer.from(candidateHash, 'hex');
    const expectedBuffer = Buffer.from(expectedHash, 'hex');

    if (candidateBuffer.length !== expectedBuffer.length) return false;
    return crypto.timingSafeEqual(candidateBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

export function getAdminPasswordHash(): string {
  return (process.env.ADMIN_PASSWORD_HASH || '').trim();
}

/**
 * Genera un token de sesión firmado con HMAC-SHA256 con expiración de 7 días.
 * Formato: v3.<expMs>.<hmacHex>
 */
export function createAdminSessionToken(ttlMs: number = SESSION_TTL_MS): string {
  const secret = getAdminPasswordHash();
  if (!secret) {
    throw new Error('ADMIN_PASSWORD_HASH no está configurado en el servidor.');
  }
  const expMs = Date.now() + ttlMs;
  const payload = `v3.${expMs}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return `${payload}.${signature}`;
}

/**
 * Verifica un valor de cookie de sesión de administrador de forma criptográfica y controla expiración.
 */
export function isValidAdminTokenValue(val?: string | null): boolean {
  if (!val) return false;
  const secret = getAdminPasswordHash();
  if (!secret) return false;
  try {
    const parts = val.split('.');
    if (parts.length !== 3) return false;
    const [version, expStr, providedSig] = parts;
    if (version !== 'v3' || !expStr || !providedSig) return false;
    if (!/^\d+$/.test(expStr)) return false;

    const expMs = Number(expStr);
    if (!Number.isFinite(expMs) || Date.now() >= expMs) return false;

    const payload = `${version}.${expStr}`;
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    const a = Buffer.from(providedSig, 'hex');
    const b = Buffer.from(expectedSig, 'hex');
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Verifica si la petición actual proviene de un administrador autenticado con cookie de sesión segura.
 */
export function verifyAdminSession(): boolean {
  try {
    const { cookies } = require('next/headers');
    const cookieStore = cookies();
    const session = cookieStore.get('admin_session');
    return isValidAdminTokenValue(session?.value);
  } catch {
    return false;
  }
}

// Control de límite de intentos (Rate Limiting) contra ataques de fuerza bruta
interface LoginAttemptRecord {
  count: number;
  resetAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var globalAdminRateLimit: Record<string, LoginAttemptRecord> | undefined;
}

const MAX_ATTEMPTS = 6;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutos

function getRateLimitStore(): Record<string, LoginAttemptRecord> {
  if (!globalThis.globalAdminRateLimit) {
    globalThis.globalAdminRateLimit = {};
  }
  return globalThis.globalAdminRateLimit;
}

export function checkAdminLoginRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const store = getRateLimitStore();
  const now = Date.now();
  const record = store[ip];

  if (!record || now > record.resetAt) {
    return { allowed: true };
  }

  if (record.count >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.ceil((record.resetAt - now) / 1000);
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true };
}

export function recordAdminLoginFailure(ip: string): void {
  const store = getRateLimitStore();
  const now = Date.now();
  const record = store[ip];

  if (!record || now > record.resetAt) {
    store[ip] = { count: 1, resetAt: now + WINDOW_MS };
  } else {
    record.count += 1;
  }
}

export function resetAdminLoginFailures(ip: string): void {
  const store = getRateLimitStore();
  delete store[ip];
}
