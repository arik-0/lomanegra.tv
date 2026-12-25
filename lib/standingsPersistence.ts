if (
  typeof process !== 'undefined' &&
  process.env.NODE_ENV === 'development' &&
  process.env.ALLOW_INSECURE_LOCAL_TLS === '1'
) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { supabaseAdmin } from './supabase/admin';
import {
  TournamentStandings,
  defaultAperturaStandings,
  defaultClausuraStandings,
  syncPlayoffMatches,
  sortGoleadores,
  TorneoType,
  DeporteType,
  CategoriaType,
  createDefaultStandings,
} from './standingsStore';

declare global {
  // eslint-disable-next-line no-var
  var globalTournamentsStore: Record<string, TournamentStandings> | undefined;
}

export function normalizeTournamentKey(
  deporte?: string,
  categoria?: string,
  torneo?: string
): string {
  if (deporte === 'apertura' || deporte === 'clausura') {
    return deporte === 'clausura' ? 'futbol_mayor_clausura' : 'futbol_mayor_apertura';
  }

  const d = (deporte || 'futbol').toLowerCase().trim();
  const isHockey = d.includes('hockey');
  const dep = isHockey ? 'hockey' : 'futbol';

  const t = (torneo || 'apertura').toLowerCase().trim();
  const tor = t === 'clausura' || t === 'segundo' ? 'clausura' : 'apertura';

  let cat = (categoria || (isHockey ? 'primera_hockey' : 'mayor')).toLowerCase().trim();
  if (cat === 'primera' || cat === 'futbol mayor' || cat === 'primera division') {
    cat = isHockey ? 'primera_hockey' : 'mayor';
  }
  if (cat === 'senior' || cat === 'futbol senior' || cat === 'seniors') cat = 'senior';
  if (cat === 'reserva_30' || cat === 'reserva +30' || cat === 'reserva especial' || cat === 'reserva30' || (cat.includes('reserva') && cat.includes('30'))) cat = 'reserva_30';
  if (cat === 'primera hockey' || cat === 'hockey primera') cat = 'primera_hockey';
  if (cat === 'sub19' || cat === 'sub 19' || cat === 'sub-19') cat = 'sub19_hockey';
  if (cat === 'sub16' || cat === 'sub 16' || cat === 'sub-16') cat = 'sub16_hockey';
  if (cat === 'sub13' || cat === 'sub 13' || cat === 'sub-13') cat = 'sub13_hockey';
  if (cat === 'mas30' || cat === '+30' || cat === 'mas 30' || cat === 'mas_30' || cat === 'mayores 30') cat = 'mas30_hockey';
  if (isHockey && !cat.endsWith('_hockey')) {
    cat = `${cat}_hockey`;
  }

  return `${dep}_${cat}_${tor}`;
}

export function normalizeTorneoKey(torneo?: string): 'apertura' | 'clausura' {
  if (!torneo) return 'apertura';
  const clean = torneo.toLowerCase().trim();
  if (clean === 'clausura' || clean === 'segundo') return 'clausura';
  return 'apertura';
}

const DATA_DIR = path.join(process.cwd(), 'data');
const PERSISTENCE_FILE = path.join(DATA_DIR, 'standings_persistence.json');

export const SYSTEM_MATCH_ID_APERTURA = '00000000-0000-0000-0000-0000000000a1';
export const SYSTEM_MATCH_ID_CLAUSURA = '00000000-0000-0000-0000-0000000000c1';
export const SYSTEM_MATCH_ID_MASTER = '00000000-0000-0000-0000-000000000000';

export function keyToUUID(key: string): string {
  if (key === 'futbol_mayor_apertura' || key === 'apertura') {
    return SYSTEM_MATCH_ID_APERTURA;
  }
  if (key === 'futbol_mayor_clausura' || key === 'clausura') {
    return SYSTEM_MATCH_ID_CLAUSURA;
  }
  const hash = crypto.createHash('md5').update('standings:' + key).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    hash.slice(12, 16),
    hash.slice(16, 20),
    hash.slice(20, 32),
  ].join('-');
}

function sanitizeStandings(st: any, key?: string): TournamentStandings {
  if (!st || typeof st !== 'object') {
    return createDefaultStandings('futbol', 'mayor', 'apertura');
  }
  const clean: TournamentStandings = {
    ...st,
    zones: Array.isArray(st.zones) ? st.zones : [],
    playoffs: Array.isArray(st.playoffs) ? st.playoffs : [],
    goleadores: Array.isArray(st.goleadores) ? sortGoleadores(st.goleadores) : [],
  };
  return clean;
}

// Cargar desde Supabase
async function loadFromSupabase(): Promise<Record<string, TournamentStandings> | null> {
  try {
    const { data: matchRows, error: mErr } = await supabaseAdmin
      .from('matches')
      .select('id, title, description')
      .like('title', '__SYSTEM_STANDINGS_%');

    if (!mErr && matchRows && matchRows.length > 0) {
      const storeMap: Record<string, TournamentStandings> = {};

      // 1. Cargar primero la copia maestra si existe
      const masterRow = matchRows.find((r) => r.title === '__SYSTEM_STANDINGS_STORE_ALL__');
      if (masterRow && masterRow.description) {
        try {
          const parsedMaster = JSON.parse(masterRow.description);
          if (parsedMaster && typeof parsedMaster === 'object') {
            for (const [k, v] of Object.entries(parsedMaster)) {
              storeMap[k] = sanitizeStandings(v, k);
            }
          }
        } catch (e) {
          console.error('[StandingsPersistence] Error parseando master row:', e);
        }
      }

      // 2. Cargar todas las filas individuales (tienen prioridad)
      for (const row of matchRows) {
        if (!row.description || row.title === '__SYSTEM_STANDINGS_STORE_ALL__') continue;
        try {
          const parsed = sanitizeStandings(JSON.parse(row.description));
          if (row.id === SYSTEM_MATCH_ID_APERTURA || row.title === '__SYSTEM_STANDINGS_APERTURA__') {
            storeMap['futbol_mayor_apertura'] = parsed;
            storeMap['apertura'] = parsed;
          } else if (row.id === SYSTEM_MATCH_ID_CLAUSURA || row.title === '__SYSTEM_STANDINGS_CLAUSURA__') {
            storeMap['futbol_mayor_clausura'] = parsed;
            storeMap['clausura'] = parsed;
          } else {
            const key = row.title
              .replace(/^__SYSTEM_STANDINGS_/, '')
              .replace(/__$/, '')
              .toLowerCase();
            storeMap[key] = parsed;
          }
        } catch (e) {
          console.error('[StandingsPersistence] Error parseando match row:', row.title, e);
        }
      }

      if (Object.keys(storeMap).length > 0) {
        return storeMap;
      }
    }
  } catch (err) {
    console.error('[StandingsPersistence] Excepción conectando a Supabase:', err);
  }
  return null;
}

// Guardar en Supabase (todas las categorías persisten permanentemente)
async function saveToSupabase(
  key: string,
  standings: TournamentStandings,
  fullStore?: Record<string, TournamentStandings>
) {
  try {
    const id = keyToUUID(key);
    const title =
      key === 'futbol_mayor_apertura' || key === 'apertura'
        ? '__SYSTEM_STANDINGS_APERTURA__'
        : key === 'futbol_mayor_clausura' || key === 'clausura'
        ? '__SYSTEM_STANDINGS_CLAUSURA__'
        : `__SYSTEM_STANDINGS_${key.toUpperCase()}__`;

    // 1. Guardar fila del torneo
    await supabaseAdmin.from('matches').upsert(
      {
        id,
        title,
        description: JSON.stringify(standings),
        date: '2099-12-31T23:59:59.000Z',
        price: 0,
        cloudflare_live_input_uid: 'system',
        is_active: false,
      },
      { onConflict: 'id' }
    );

    // 2. Si se proveyó el almacén global completo, guardar copia de respaldo maestra
    if (fullStore && Object.keys(fullStore).length > 0) {
      try {
        await supabaseAdmin.from('matches').upsert(
          {
            id: SYSTEM_MATCH_ID_MASTER,
            title: '__SYSTEM_STANDINGS_STORE_ALL__',
            description: JSON.stringify(fullStore),
            date: '2099-12-31T23:59:59.000Z',
            price: 0,
            cloudflare_live_input_uid: 'system',
            is_active: false,
          },
          { onConflict: 'id' }
        );
      } catch {}
    }
  } catch (err) {
    console.error('[StandingsPersistence] Excepción guardando en Supabase:', err);
  }
}

// Copia de seguridad en disco
function saveToPersistenceFile(store: Record<string, TournamentStandings>) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(PERSISTENCE_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('[StandingsPersistence] Error al guardar persistencia en disco:', err);
  }
}

function loadFromPersistenceFile(): Record<string, TournamentStandings> | null {
  try {
    if (fs.existsSync(PERSISTENCE_FILE)) {
      const content = fs.readFileSync(PERSISTENCE_FILE, 'utf8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (err) {
    console.error('[StandingsPersistence] Error al leer archivo de persistencia:', err);
  }
  return null;
}

let initPromise: Promise<void> | null = null;

export async function ensureGlobalStore(): Promise<Record<string, TournamentStandings>> {
  if (globalThis.globalTournamentsStore && Object.keys(globalThis.globalTournamentsStore).length > 0) {
    return globalThis.globalTournamentsStore;
  }

  if (!initPromise) {
    initPromise = (async () => {
      try {
        // 1. Cargar desde Supabase como fuente primaria
        const fromSupabase = await loadFromSupabase();
        const fromDisk = loadFromPersistenceFile();

        const mergedStore: Record<string, TournamentStandings> = {
          ...(fromDisk || {}),
          ...(fromSupabase || {}),
        };

        if (Object.keys(mergedStore).length > 0) {
          globalThis.globalTournamentsStore = mergedStore;
          saveToPersistenceFile(mergedStore);
          return;
        }
      } catch (err) {
        console.error('[StandingsPersistence] Error en carga inicial:', err);
      } finally {
        // CRÍTICO: siempre resetear initPromise para poder reintentar si el store quedó vacío
        initPromise = null;
      }

      // Si llegamos aquí, ni Supabase ni disco devolvieron datos.
      // Intentar disco nuevamente antes de usar defaults (puede ser timing en serverless)
      const diskRetry = loadFromPersistenceFile();
      if (diskRetry && Object.keys(diskRetry).length > 0) {
        globalThis.globalTournamentsStore = diskRetry;
        return;
      }

      // 2. Fallback con estructuras iniciales (solo si no hay NADA guardado)
      const initialStore: Record<string, TournamentStandings> = {
        apertura: JSON.parse(JSON.stringify(defaultAperturaStandings)),
        clausura: JSON.parse(JSON.stringify(defaultClausuraStandings)),
        futbol_mayor_apertura: JSON.parse(JSON.stringify(defaultAperturaStandings)),
        futbol_mayor_clausura: JSON.parse(JSON.stringify(defaultClausuraStandings)),
      };
      globalThis.globalTournamentsStore = initialStore;
      saveToPersistenceFile(initialStore);
      saveToSupabase('apertura', initialStore.apertura, initialStore).catch(() => {});
      saveToSupabase('clausura', initialStore.clausura, initialStore).catch(() => {});
    })();
  }

  await initPromise;
  return globalThis.globalTournamentsStore!;
}

// Inicialización asincrónica inmediata al importar el módulo
ensureGlobalStore().catch((err) => {
  console.error('[StandingsPersistence] Error en inicialización temprana:', err);
});

async function loadSingleFromSupabase(key: string): Promise<TournamentStandings | null> {
  try {
    const id = keyToUUID(key);
    const { data, error } = await supabaseAdmin
      .from('matches')
      .select('id, title, description')
      .eq('id', id)
      .maybeSingle();

    if (!error && data?.description) {
      return sanitizeStandings(JSON.parse(data.description), key);
    }
  } catch (err) {
    console.error('[StandingsPersistence] Error leyendo fila individual en Supabase:', key, err);
  }
  return null;
}

export async function getStandings(
  query?:
    | string
    | { deporte?: DeporteType | string; categoria?: CategoriaType | string; torneo?: TorneoType | string }
): Promise<TournamentStandings> {
  const store = await ensureGlobalStore();

  let deporte: string | undefined;
  let categoria: string | undefined;
  let torneo: string | undefined;

  if (typeof query === 'string') {
    torneo = query;
  } else if (query) {
    deporte = query.deporte;
    categoria = query.categoria;
    torneo = query.torneo;
  }

  const key = normalizeTournamentKey(deporte, categoria, torneo);

  // Priorizar lectura directa de la fila individual del torneo en Supabase
  // para garantizar aislamiento absoluto entre categorías y torneos en contenedores serverless
  const directRow = await loadSingleFromSupabase(key);
  if (directRow) {
    const synced = syncPlayoffMatches({
      ...directRow,
      deporte: (deporte as DeporteType) || directRow.deporte || 'futbol',
      categoria: (categoria as CategoriaType) || directRow.categoria || 'mayor',
      torneo: (torneo as TorneoType) || directRow.torneo || 'apertura',
    });
    store[key] = synced;
    if (key === 'futbol_mayor_apertura') store['apertura'] = synced;
    if (key === 'futbol_mayor_clausura') store['clausura'] = synced;
    return synced;
  }

  if (store[key]) {
    const synced = syncPlayoffMatches(store[key]);
    store[key] = synced;
    return synced;
  }

  // Compatibilidad hacia atrás
  if ((key === 'futbol_mayor_apertura' || !deporte) && store['apertura']) {
    const synced = syncPlayoffMatches(store['apertura']);
    store['apertura'] = synced;
    return synced;
  }
  if ((key === 'futbol_mayor_clausura' || !deporte) && store['clausura']) {
    const synced = syncPlayoffMatches(store['clausura']);
    store['clausura'] = synced;
    return synced;
  }

  // El store en memoria no tiene esta key → puede ser un cold-start serverless.
  // Intentar recargar desde Supabase antes de generar un default vacío.
  try {
    const freshFromSupabase = await loadFromSupabase();
    if (freshFromSupabase && Object.keys(freshFromSupabase).length > 0) {
      // Merge y actualizar el store global con los datos frescos
      Object.assign(store, freshFromSupabase);
      if (globalThis.globalTournamentsStore) {
        Object.assign(globalThis.globalTournamentsStore, freshFromSupabase);
      }
      saveToPersistenceFile(store);
      if (store[key]) {
        const synced = syncPlayoffMatches(store[key]);
        store[key] = synced;
        return synced;
      }
    }
  } catch (retryErr) {
    console.error('[StandingsPersistence] Reintento de carga desde Supabase falló:', retryErr);
  }

  // Si no existe para este deporte y categoría, generar plantilla limpia y guardarla
  const generated = createDefaultStandings(
    (deporte as DeporteType) || 'futbol',
    (categoria as CategoriaType) || 'mayor',
    (torneo as TorneoType) || 'apertura'
  );

  const syncedGenerated = syncPlayoffMatches(generated);
  store[key] = syncedGenerated;
  saveToPersistenceFile(store);
  saveToSupabase(key, syncedGenerated, store).catch(() => {});

  return syncedGenerated;
}

export function getStandingsSync(
  query?:
    | string
    | { deporte?: DeporteType | string; categoria?: CategoriaType | string; torneo?: TorneoType | string }
): TournamentStandings {
  let deporte: string | undefined;
  let categoria: string | undefined;
  let torneo: string | undefined;

  if (typeof query === 'string') {
    torneo = query;
  } else if (query) {
    deporte = query.deporte;
    categoria = query.categoria;
    torneo = query.torneo;
  }

  const key = normalizeTournamentKey(deporte, categoria, torneo);

  if (globalThis.globalTournamentsStore && globalThis.globalTournamentsStore[key]) {
    return syncPlayoffMatches(globalThis.globalTournamentsStore[key]);
  }
  const fromDisk = loadFromPersistenceFile();
  if (fromDisk && fromDisk[key]) {
    if (!globalThis.globalTournamentsStore) globalThis.globalTournamentsStore = fromDisk;
    return syncPlayoffMatches(fromDisk[key]);
  }

  return syncPlayoffMatches(
    createDefaultStandings(
      (deporte as DeporteType) || 'futbol',
      (categoria as CategoriaType) || 'mayor',
      (torneo as TorneoType) || 'apertura'
    )
  );
}

export async function updateStandings(
  newStandings: Partial<TournamentStandings>,
  queryOverride?:
    | string
    | { deporte?: DeporteType | string; categoria?: CategoriaType | string; torneo?: TorneoType | string }
): Promise<TournamentStandings> {
  const store = await ensureGlobalStore();

  let deporte = newStandings.deporte;
  let categoria = newStandings.categoria;
  let torneo = newStandings.torneo;

  if (typeof queryOverride === 'string') {
    torneo = queryOverride as any;
  } else if (queryOverride) {
    if (queryOverride.deporte) deporte = queryOverride.deporte as any;
    if (queryOverride.categoria) categoria = queryOverride.categoria as any;
    if (queryOverride.torneo) torneo = queryOverride.torneo as any;
  }

  const key = normalizeTournamentKey(deporte, categoria, torneo);
  const current = store[key] || createDefaultStandings(deporte, categoria, torneo);

  const merged: TournamentStandings = {
    ...current,
    ...newStandings,
    deporte: deporte || current.deporte || 'futbol',
    categoria: categoria || current.categoria || 'mayor',
    torneo: (torneo as TorneoType) || current.torneo || 'apertura',
  };

  if (Array.isArray(merged.goleadores)) {
    merged.goleadores = sortGoleadores(merged.goleadores);
  }
  const synced = syncPlayoffMatches(merged);
  store[key] = synced;

  // Retrocompatibilidad
  if (key === 'futbol_mayor_apertura') {
    store['apertura'] = synced;
  } else if (key === 'futbol_mayor_clausura') {
    store['clausura'] = synced;
  }

  // Guardar copia local en disco
  saveToPersistenceFile(store);

  // Persistir en Supabase tanto el torneo como el respaldo maestro
  await saveToSupabase(key, synced, store);

  return synced;
}

export async function resetStandings(
  query?:
    | string
    | { deporte?: DeporteType | string; categoria?: CategoriaType | string; torneo?: TorneoType | string }
): Promise<TournamentStandings> {
  const store = await ensureGlobalStore();

  let deporte: string | undefined;
  let categoria: string | undefined;
  let torneo: string | undefined;

  if (typeof query === 'string') {
    torneo = query;
  } else if (query) {
    deporte = query.deporte;
    categoria = query.categoria;
    torneo = query.torneo;
  }

  const key = normalizeTournamentKey(deporte, categoria, torneo);
  const defaultData = createDefaultStandings(
    (deporte as DeporteType) || 'futbol',
    (categoria as CategoriaType) || 'mayor',
    (torneo as TorneoType) || 'apertura'
  );

  store[key] = JSON.parse(JSON.stringify(defaultData));
  if (key === 'futbol_mayor_apertura') store['apertura'] = store[key];
  if (key === 'futbol_mayor_clausura') store['clausura'] = store[key];

  saveToPersistenceFile(store);

  await saveToSupabase(key, store[key], store);
  return store[key];
}

