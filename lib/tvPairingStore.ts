import { supabaseAdmin } from './supabase/admin';

export interface TvPairingSession {
  code: string;
  deviceId: string;
  matchId?: string;
  createdAt: number;
  expiresAt: number;
  status: 'pending' | 'authorized' | 'rejected';
  guestEmail?: string;
  matchTitle?: string;
}

// Caché / fallback local en memoria si Supabase no responde
declare global {
  // eslint-disable-next-line no-var
  var globalTvPairingStore: Record<string, TvPairingSession> | undefined;
}

const SYSTEM_TV_PAIRING_ID = '00000000-0000-0000-0000-000000000077';
const SYSTEM_TV_PAIRING_TITLE = '__SYSTEM_TV_PAIRING__';
const TTL_MS = 15 * 60 * 1000; // 15 minutos de validez
const AUTHORIZED_TTL_MS = 4 * 60 * 60 * 1000; // 4 horas una vez autorizado

function getMemoryStore(): Record<string, TvPairingSession> {
  if (!globalThis.globalTvPairingStore) {
    globalThis.globalTvPairingStore = {};
  }
  return globalThis.globalTvPairingStore;
}

function pruneExpired(store: Record<string, TvPairingSession>): Record<string, TvPairingSession> {
  const now = Date.now();
  const pruned: Record<string, TvPairingSession> = {};
  for (const [code, session] of Object.entries(store)) {
    if (session && typeof session.expiresAt === 'number' && session.expiresAt > now) {
      pruned[code] = session;
    }
  }
  return pruned;
}

async function loadPairingStore(): Promise<Record<string, TvPairingSession>> {
  const mem = getMemoryStore();
  try {
    const { data, error } = await supabaseAdmin
      .from('matches')
      .select('description')
      .eq('id', SYSTEM_TV_PAIRING_ID)
      .maybeSingle();

    if (error) {
      console.warn('[TvPairingStore] Error leyendo Supabase, usando memoria:', error.message);
      return pruneExpired(mem);
    }

    if (data?.description) {
      const parsed = JSON.parse(data.description);
      if (parsed && typeof parsed === 'object') {
        const cleaned = pruneExpired(parsed as Record<string, TvPairingSession>);
        globalThis.globalTvPairingStore = cleaned;
        return cleaned;
      }
    }
    return pruneExpired(mem);
  } catch (err) {
    console.warn('[TvPairingStore] Excepción leyendo Supabase, usando memoria:', err);
    return pruneExpired(mem);
  }
}

async function savePairingStore(store: Record<string, TvPairingSession>): Promise<void> {
  const cleaned = pruneExpired(store);
  globalThis.globalTvPairingStore = cleaned;
  try {
    const { error } = await supabaseAdmin.from('matches').upsert(
      {
        id: SYSTEM_TV_PAIRING_ID,
        title: SYSTEM_TV_PAIRING_TITLE,
        description: JSON.stringify(cleaned),
        date: new Date('2099-01-01T00:00:00.000Z').toISOString(),
        price: 0,
        cloudflare_live_input_uid: 'system_tv_pairing',
        is_active: false,
      },
      { onConflict: 'id' }
    );
    if (error) {
      console.warn('[TvPairingStore] Error guardando en Supabase:', error.message);
    }
  } catch (err) {
    console.warn('[TvPairingStore] Excepción guardando en Supabase:', err);
  }
}

// Genera un código limpio y fácil de leer en la tele (ej: PL-4829)
export function generateCleanTvCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let numPart = '';
  for (let i = 0; i < 4; i++) {
    numPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `PL-${numPart}`;
}

export async function createTvPairingSession(
  deviceId: string,
  matchId?: string,
  matchTitle?: string
): Promise<TvPairingSession> {
  const store = await loadPairingStore();
  const now = Date.now();

  // Si el dispositivo ya tenía un código activo pendiente, reutilizarlo
  for (const code of Object.keys(store)) {
    if (store[code].deviceId === deviceId && store[code].expiresAt > now && store[code].status === 'pending') {
      store[code].matchId = matchId || store[code].matchId;
      store[code].matchTitle = matchTitle || store[code].matchTitle;
      await savePairingStore(store);
      return store[code];
    }
  }

  let code = generateCleanTvCode();
  while (store[code]) {
    code = generateCleanTvCode();
  }

  const session: TvPairingSession = {
    code,
    deviceId,
    matchId,
    matchTitle,
    createdAt: now,
    expiresAt: now + TTL_MS,
    status: 'pending',
  };

  store[code] = session;
  await savePairingStore(store);
  return session;
}

export async function getTvPairingSession(code: string): Promise<TvPairingSession | null> {
  const store = await loadPairingStore();
  const cleanCode = code.toUpperCase().trim();
  const session = store[cleanCode];
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    delete store[cleanCode];
    await savePairingStore(store);
    return null;
  }
  return session;
}

export async function authorizeTvPairingSession(
  code: string,
  guestEmail: string
): Promise<{ success: boolean; session?: TvPairingSession; error?: string }> {
  const store = await loadPairingStore();
  const cleanCode = code.toUpperCase().trim();
  const session = store[cleanCode];

  if (!session) {
    return { success: false, error: 'Código de televisión no encontrado o ya expiró.' };
  }

  if (Date.now() > session.expiresAt) {
    delete store[cleanCode];
    await savePairingStore(store);
    return { success: false, error: 'El código ha expirado. Genera uno nuevo en tu televisor.' };
  }

  session.status = 'authorized';
  session.guestEmail = guestEmail.toLowerCase().trim();
  // Extender validez a 4 horas una vez autorizada la tele
  session.expiresAt = Date.now() + AUTHORIZED_TTL_MS;

  store[cleanCode] = session;
  await savePairingStore(store);

  return { success: true, session };
}
