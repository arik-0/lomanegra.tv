import Link from 'next/link';
import Image from 'next/image';
import { cookies } from 'next/headers';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getStoredMatches } from '@/lib/adminStore';
import { MatchHeroBadge, MatchHeroCountdown } from '@/components/MatchHeroStatus';
import SponsorsStrip from '@/components/SponsorsStrip';
import SponsorsTicker from '@/components/SponsorsTicker';
import { getTeamLogo } from '@/lib/standingsStore';
import { sanitizeRegionalText } from '@/lib/sanitize';
import MatchPoster from '@/components/MatchPoster';
import {
  Calendar,
  PlayCircle,
  ShoppingCart,
  Radio,
  Trophy,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Clock,
  Camera,
  Smartphone,
} from 'lucide-react';

export const revalidate = 0; // Datos frescos en cada petición

export default async function HomePage() {
  const isSupabaseConfigured = true;

  let user = null;
  let matches: any[] | null = null;
  let approvedMatchIds = new Set<string>();

  if (isSupabaseConfigured) {
    try {
      const withTimeout = async <T,>(p: PromiseLike<T>, ms = 2500): Promise<T | null> => {
        let t: any;
        const timeout = new Promise<null>((res) => {
          t = setTimeout(() => res(null), ms);
        });
        try {
          const res = await Promise.race([Promise.resolve(p), timeout]);
          clearTimeout(t);
          return res as T;
        } catch {
          clearTimeout(t);
          return null;
        }
      };

      const supabase = createServerSupabaseClient();
      const authRes: any = await withTimeout(supabase.auth.getUser(), 2000);
      user = authRes?.data?.user || null;

      const matchesRes: any = await withTimeout(
        supabaseAdmin
          .from('matches')
          .select('*')
          .eq('is_active', true)
          .order('date', { ascending: true }),
        5000
      );

      if (matchesRes && !matchesRes.error && Array.isArray(matchesRes.data)) {
        matches = matchesRes.data
          .filter((m: any) => !m.title?.startsWith('__SYSTEM_'))
          .map((m: any) => {
            const rawDesc = m.description || '';
            const isTbd =
              rawDesc.includes('[A CONFIRMAR]') ||
              (m.date && new Date(m.date).getFullYear() >= 2099);

            let league = m.league || 'Liga Deportiva del Sur';
            let category = m.category || 'Primera';
            if (category === 'Fútbol Mayor') category = 'Primera';
            let is_live = m.is_live !== undefined ? Boolean(m.is_live) : false;

            const metaMatch = rawDesc.match(/\[META:(\{.*?\})\]/);
            if (metaMatch) {
              try {
                const parsed = JSON.parse(metaMatch[1]);
                if (parsed.league) league = parsed.league;
                if (parsed.category) category = parsed.category;
                if (category === 'Fútbol Mayor') category = 'Primera';
                if (parsed.is_live !== undefined) is_live = Boolean(parsed.is_live);
              } catch {}
            }

            const cleanDesc = rawDesc
              .replace(/\[META:\{.*?\}\]/g, '')
              .replace('[A CONFIRMAR]', '')
              .trim();

            return {
              ...m,
              title: sanitizeRegionalText(m.title || 'Blanco y Negro vs Rival'),
              is_date_confirmed: !isTbd,
              date: isTbd ? null : m.date,
              description: sanitizeRegionalText(cleanDesc),
              league: sanitizeRegionalText(league),
              category: sanitizeRegionalText(category),
              is_live,
            };
          });
      }

      if (!user) {
        const cookieStore = cookies();
        const cookieEmail = cookieStore.get('lomonegro_user_email')?.value;
        if (cookieEmail) {
          user = { id: 'guest-buyer', email: cookieEmail.toLowerCase().trim() };
        }
      }

      const isValidUUID = (str?: string | null): boolean =>
        !!str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

      if (user) {
        let q = supabaseAdmin.from('purchases').select('match_id').eq('status', 'approved');
        const cleanUserEmail = user.email?.toLowerCase().trim();
        if (isValidUUID(user.id)) {
          if (cleanUserEmail) {
            q = q.or(`user_id.eq.${user.id},guest_email.ilike.${cleanUserEmail}`);
          } else {
            q = q.eq('user_id', user.id);
          }
        } else if (cleanUserEmail) {
          q = q.ilike('guest_email', cleanUserEmail);
        }
        const purchasesRes: any = await withTimeout(q, 3000);

        if (purchasesRes?.data) {
          approvedMatchIds = new Set(purchasesRes.data.map((p: any) => p.match_id));
        }
      }
    } catch {
      matches = null;
    }
  }

  // Combinar partidos de Supabase o del almacén de administración (solo si Supabase falló por red)
  const adminMatches = getStoredMatches().map((m) => ({
    ...m,
    title: sanitizeRegionalText(m.title || 'Blanco y Negro vs Rival'),
    description: sanitizeRegionalText(m.description || ''),
    category: m.category === 'Fútbol Mayor' ? 'Primera' : (m.category || 'Primera'),
    price: Number(m.price) || 12000,
  }));

  // Si Supabase respondió (incluso con [] cuando no hay partidos activos), esa es la ÚNICA fuente de verdad
  const candidateList = matches !== null ? matches : adminMatches;

  const seenIds = new Set<string>();
  const combinedMatches = candidateList.filter((m) => {
    if (!m || !m.id || seenIds.has(m.id)) return false;
    seenIds.add(m.id);
    return true;
  });

  // Filtrar exclusivamente partidos activos de Pasión Lomonegra
  const activeMatches = combinedMatches.filter(
    (m) =>
      m.is_active !== false &&
      !(m.title || '').toLowerCase().includes('boca juniors vs river') &&
      !(m.title || '').toLowerCase().includes('real madrid') &&
      !(m.title || '').toLowerCase().includes('argentina vs')
  );

  const now = Date.now();

  // Buscar todos los partidos confirmados con fecha futura o en curso (hasta 12 horas de iniciados)
  // y ordenarlos cronológicamente: el más próximo siempre queda primero
  const upcomingConfirmedMatches = activeMatches
    .filter((m) => m.is_date_confirmed !== false && m.date)
    .map((m) => ({ ...m, timestamp: new Date(m.date!).getTime() }))
    .filter((m) => !isNaN(m.timestamp) && m.timestamp + 12 * 3600 * 1000 >= now)
    .sort((a, b) => a.timestamp - b.timestamp);

  // Si no hay partidos confirmados próximos, buscar uno "A Confirmar"
  const pendingMatch = activeMatches.find((m) => !m.is_date_confirmed || !m.date);

  // El partido estelar seleccionado automáticamente (o null si no hay partidos en cartelera)
  const featuredMatch =
    upcomingConfirmedMatches[0] ||
    pendingMatch ||
    activeMatches[0] ||
    null;

  // Sanitizar descripción eliminando textos publicitarios obsoletos o redundantes
  const cleanDescription = featuredMatch
    ? (featuredMatch.description || '')
        .replace(/transmisi[oó]n exclusiva en 4k ultra hd.*?relatos oficiales\.?/gi, '')
        .replace(/acceso exclusivo pay-per-view.*?clubes\.?/gi, '')
        .trim() || 'Transmisión oficial en directo para toda la hinchada lomonegra.'
    : '';

  const otherMatches = featuredMatch
    ? activeMatches.filter((m) => m.id !== featuredMatch.id)
    : [];

  // Estado de confirmación de la fecha para el contador
  const isFeaturedDateConfirmed = Boolean(
    featuredMatch && featuredMatch.is_date_confirmed !== false && featuredMatch.date
  );

  const featuredParts = (featuredMatch?.title || '').split(/vs/i);
  const featuredT1 = featuredParts[0]?.trim() || 'Blanco y Negro';
  const featuredT2 = featuredParts[1]?.trim() || 'Rival';
  const featuredT1Logo = getTeamLogo(featuredT1) || '/teams/Blanco y Negro.png';
  const featuredT2Logo = getTeamLogo(featuredT2) || '/teams/ifc.png';

  return (
    <main className="relative min-h-screen bg-[#07070b] text-white px-4 py-6 sm:px-6 lg:px-8 overflow-x-clip">
      {/* Halo ambiental superior de estadio */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[480px] stadium-glow -z-0" />

      <div className="relative z-10 max-w-7xl mx-auto space-y-8 sm:space-y-10">
        {/* Banda de sponsors continua y dinámica */}
        <SponsorsTicker />

        {/* ============================================================================== */}
        {/* 1. HERO ESTELAR BROADCAST PREMIUM                                              */}
        {/* ============================================================================== */}
        {featuredMatch ? (
          <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#13131d] via-[#0d0d14] to-[#09090e] ring-1 ring-white/[0.09] shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
            {/* Línea de luz superior sutil */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent z-20" />
            {/* Resplandor radial de atmósfera */}
            <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_60%_55%_at_30%_35%,rgba(220,38,38,0.16),transparent_72%)]" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center p-6 sm:p-8 lg:p-12 relative z-10">
              {/* Información y Compra Directa */}
              <div className="lg:col-span-7 space-y-6">
                <MatchHeroBadge
                  targetDate={featuredMatch.date}
                  isDateConfirmed={isFeaturedDateConfirmed}
                />

                <div>
                  <div className="text-[11px] font-sans font-bold uppercase tracking-[0.2em] text-red-400 mb-2">
                    {featuredMatch.category
                      ? `Transmisión de ${featuredMatch.category}`
                      : 'Transmisión Oficial'}
                  </div>
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-[0.025em] text-white leading-[0.98] [text-shadow:0_4px_30px_rgba(0,0,0,0.85)]">
                    {featuredMatch.title}
                  </h1>
                  <p className="mt-3 text-zinc-300/90 text-sm sm:text-[15px] leading-relaxed max-w-xl font-sans">
                    {cleanDescription}
                  </p>
                </div>

                {/* Precio y CTA Principal */}
                <div className="pt-1 flex flex-wrap items-center gap-5 sm:gap-7">
                  <div>
                    <span className="text-[11px] font-sans font-medium text-zinc-400 block mb-0.5">
                      Pase de transmisión
                    </span>
                    <span className="inline-flex items-baseline gap-1.5 text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-white">
                      <span>${Number(featuredMatch.price || 12000).toLocaleString('es-AR')}</span>
                      <span className="text-xs font-bold text-red-400">ARS</span>
                    </span>
                  </div>

                  {approvedMatchIds.has(featuredMatch.id) ? (
                    <Link
                      href={`/partido/${featuredMatch.id}`}
                      prefetch={true}
                      className="group flex items-center gap-2.5 px-7 py-3.5 rounded-full font-bold text-sm tracking-wide transition-all duration-200 shadow-[0_8px_28px_rgba(220,38,38,0.4)] hover:shadow-[0_10px_36px_rgba(220,38,38,0.55)] active:scale-95 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white"
                    >
                      <PlayCircle className="w-5 h-5" />
                      <span>Ver Transmisión</span>
                    </Link>
                  ) : isFeaturedDateConfirmed ? (
                    <Link
                      href={`/partido/${featuredMatch.id}`}
                      prefetch={true}
                      className="group flex items-center gap-2.5 px-7 py-3.5 rounded-full font-bold text-sm tracking-wide transition-all duration-200 shadow-[0_8px_28px_rgba(220,38,38,0.4)] hover:shadow-[0_10px_36px_rgba(220,38,38,0.55)] active:scale-95 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>Comprar Pase Directo</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  ) : (
                    <Link
                      href={`/partido/${featuredMatch.id}`}
                      prefetch={true}
                      className="flex items-center gap-2 px-6 py-3 rounded-full font-semibold text-xs uppercase tracking-wider bg-amber-500/10 hover:bg-amber-500/20 ring-1 ring-amber-500/35 text-amber-300 transition-all"
                    >
                      <Clock className="w-4 h-4 text-amber-400" />
                      <span>Venta al confirmar fecha</span>
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-sans text-zinc-400">
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-red-400" />
                    Sin cuenta requerida
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span>Mercado Pago</span>
                  <span className="text-zinc-600">·</span>
                  <span>1 Pantalla HD</span>
                </div>

                {/* Duelo de Escudos Oficiales */}
                <div className="flex items-center gap-4 sm:gap-6 bg-white/[0.04] ring-1 ring-white/[0.09] px-4 py-3 rounded-2xl w-fit backdrop-blur-md">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 relative drop-shadow-md">
                      <Image
                        src={featuredT1Logo}
                        alt={featuredT1}
                        fill
                        className="object-contain"
                        unoptimized
                      />
                    </div>
                    <span className="font-semibold text-xs sm:text-sm text-white tracking-wide">
                      {featuredT1}
                    </span>
                  </div>

                  <div className="px-2.5 py-0.5 bg-red-600/90 text-white rounded-full font-mono font-black text-[10px] uppercase tracking-wider shadow-sm">
                    VS
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 relative drop-shadow-md">
                      <Image
                        src={featuredT2Logo}
                        alt={featuredT2}
                        fill
                        className="object-contain"
                        unoptimized
                      />
                    </div>
                    <span className="font-semibold text-xs sm:text-sm text-white tracking-wide">
                      {featuredT2}
                    </span>
                  </div>
                </div>

                {/* Cuenta Regresiva */}
                <MatchHeroCountdown
                  targetDate={featuredMatch.date}
                  isDateConfirmed={isFeaturedDateConfirmed}
                />
              </div>

              {/* Afiche Oficial del Partido */}
              <div className="lg:col-span-5">
                <Link
                  href={`/partido/${featuredMatch.id}`}
                  prefetch={true}
                  className="block relative rounded-2xl overflow-hidden ring-1 ring-white/[0.12] hover:ring-red-500/50 transition-all duration-300 shadow-[0_16px_48px_rgba(0,0,0,0.6)] group"
                >
                  <MatchPoster
                    title={featuredMatch.title}
                    imageUrl={featuredMatch.image_url}
                    league={featuredMatch.league}
                    category={featuredMatch.category}
                    size="hero"
                    priority={true}
                  />
                  <div className="absolute bottom-3 right-3 px-3.5 py-2 rounded-full bg-black/75 backdrop-blur-md ring-1 ring-white/[0.15] text-white text-xs font-semibold flex items-center gap-2 group-hover:bg-red-600 group-hover:ring-red-400/60 transition-all z-30 shadow-lg">
                    <PlayCircle className="w-4 h-4 text-red-400 group-hover:text-white transition-colors" />
                    <span>Ingresar</span>
                  </div>
                </Link>
              </div>
            </div>
          </section>
        ) : (
          /* ESTADO LIMPIO Y RESILIENTE CUANDO NO HAY PARTIDOS ACTIVOS */
          <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#13131d] via-[#0d0d14] to-[#09090e] ring-1 ring-white/[0.09] shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent z-20" />
            <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_60%_55%_at_30%_35%,rgba(220,38,38,0.14),transparent_72%)]" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center p-6 sm:p-8 lg:p-12 relative z-10">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-amber-500/10 ring-1 ring-amber-500/30 text-amber-300">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Cartelera en actualización · Próxima fecha</span>
                </div>

                <div>
                  <div className="text-[11px] font-sans font-bold uppercase tracking-[0.2em] text-red-400 mb-2">
                    Canal Oficial · Pasión Lomonegra
                  </div>
                  <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-[1.02] [text-shadow:0_4px_30px_rgba(0,0,0,0.85)]">
                    Sin transmisiones programadas en este momento
                  </h1>
                  <p className="mt-3 text-zinc-300/90 text-sm sm:text-[15px] leading-relaxed max-w-xl font-sans">
                    Estamos preparando la cartelera para la próxima fecha de Blanco y Negro. Mientras se confirma el horario oficial, podés seguir las posiciones, el fixture, los play-offs y la galería multimedia del club.
                  </p>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Link
                    href="/posiciones"
                    className="group flex items-center gap-2 px-6 py-3.5 rounded-full font-bold text-sm tracking-wide transition-all duration-200 shadow-[0_8px_28px_rgba(220,38,38,0.4)] hover:shadow-[0_10px_36px_rgba(220,38,38,0.55)] active:scale-95 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white"
                  >
                    <Trophy className="w-4 h-4" />
                    <span>Ver Tablas &amp; Play-Offs</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>

                  <Link
                    href="/galeria"
                    className="flex items-center gap-2 px-5 py-3.5 rounded-full font-semibold text-sm bg-white/[0.06] hover:bg-white/[0.11] ring-1 ring-white/[0.1] text-white transition-all"
                  >
                    <Camera className="w-4 h-4 text-red-400" />
                    <span>Galería &amp; Videos</span>
                  </Link>

                  <Link
                    href="/app"
                    className="flex items-center gap-2 px-5 py-3.5 rounded-full font-semibold text-sm bg-white/[0.04] hover:bg-white/[0.09] ring-1 ring-white/[0.08] text-zinc-200 transition-all"
                  >
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>App Oficial</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden ring-1 ring-white/[0.1] bg-gradient-to-b from-[#12121b] to-[#09090e] aspect-video flex flex-col items-center justify-center p-6 text-center shadow-[0_16px_48px_rgba(0,0,0,0.6)]">
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_60%_at_50%_50%,rgba(220,38,38,0.16),transparent_75%)] pointer-events-none" />
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 mb-3 drop-shadow-[0_10px_24px_rgba(0,0,0,0.8)]">
                    <Image
                      src="/teams/Blanco y Negro.png"
                      alt="Club Blanco y Negro"
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  </div>
                  <div className="text-lg font-display font-black uppercase tracking-wide text-white">
                    Pasión Lomonegra TV
                  </div>
                  <div className="text-xs font-sans text-zinc-400 mt-1 max-w-xs">
                    La transmisión se activará al confirmarse el próximo encuentro
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================================== */}
        {/* 2. GRILLA DE 4 MÉTRICAS BROADCAST                                              */}
        {/* ============================================================================== */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#0d0d14]/90 backdrop-blur-md ring-1 ring-white/[0.08] rounded-[24px] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
          {/* Métrica 1 */}
          <div className="p-5 sm:p-6 text-left hover:bg-white/[0.02] transition-colors">
            <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Calidad de señal
            </div>
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-white leading-none">
              1080p{' '}
              <span className="text-[10px] sm:text-xs font-bold text-red-300 bg-red-500/15 ring-1 ring-red-500/35 px-2 py-0.5 rounded-full align-middle">
                60 FPS
              </span>
            </div>
            <div className="text-xs text-zinc-400 mt-2 font-sans">
              Alta definición en directo
            </div>
          </div>

          {/* Métrica 2 */}
          <div className="p-5 sm:p-6 text-left hover:bg-white/[0.02] transition-colors">
            <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Comienza
            </div>
            {featuredMatch && isFeaturedDateConfirmed && featuredMatch.date ? (
              <div className="space-y-1">
                <div className="text-xs font-semibold text-zinc-300 font-sans tracking-wide">
                  {new Date(featuredMatch.date)
                    .toLocaleDateString('es-AR', {
                      weekday: 'short',
                      day: '2-digit',
                      month: 'short',
                      timeZone: 'America/Argentina/Buenos_Aires',
                    })
                    .toUpperCase()}
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-white leading-none">
                  {new Date(featuredMatch.date).toLocaleTimeString('es-AR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                    timeZone: 'America/Argentina/Buenos_Aires',
                  })}{' '}
                  <span className="text-xs sm:text-sm font-bold text-red-400">HS</span>
                </div>
              </div>
            ) : (
              <div className="text-xl sm:text-2xl font-black font-display tracking-wide text-amber-300 leading-none">
                {featuredMatch ? 'A Confirmar' : 'Próximamente'}
              </div>
            )}
            <div className="text-xs text-red-400 mt-2 font-sans font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
              <span>{featuredMatch ? 'Transmisión en vivo' : 'Agenda oficial'}</span>
            </div>
          </div>

          {/* Métrica 3 */}
          <div className="p-5 sm:p-6 text-left hover:bg-white/[0.02] transition-colors">
            <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Pase digital
            </div>
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-white leading-none">
              ${Number(featuredMatch?.price || 12000).toLocaleString('es-AR')}{' '}
              <span className="text-xs font-bold text-red-400">ARS</span>
            </div>
            <div className="text-xs text-zinc-400 mt-2 font-sans">
              Pago único, sin abono
            </div>
          </div>

          {/* Métrica 4 */}
          <div className="p-5 sm:p-6 text-left hover:bg-white/[0.02] transition-colors">
            <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Acceso &amp; conexión
            </div>
            <div className="text-2xl sm:text-3xl font-black font-display tracking-wide text-white leading-none">
              1 Pantalla
            </div>
            <div className="text-xs text-zinc-400 mt-2 font-sans">
              Directo con tu email
            </div>
          </div>
        </div>

        {/* ============================================================================== */}
        {/* 3. CARTELERA DE OTROS ENCUENTROS                                               */}
        {/* ============================================================================== */}
        {otherMatches.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-end justify-between px-1">
              <div>
                <div className="text-[11px] font-sans font-bold uppercase tracking-[0.2em] text-red-400 mb-1">
                  Agenda de transmisiones
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight uppercase">
                  Próximos Partidos en Cartelera
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {otherMatches.map((match) => {
                const hasAccess = approvedMatchIds.has(match.id);
                const isDateConfirmed = match.is_date_confirmed !== false && !!match.date;
                const matchDate = isDateConfirmed && match.date ? new Date(match.date) : null;

                return (
                  <div
                    key={match.id}
                    className="group bg-gradient-to-b from-[#12121a] to-[#0c0c12] ring-1 ring-white/[0.08] hover:ring-red-500/40 rounded-2xl p-4 flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
                  >
                    <div>
                      <Link
                        href={`/partido/${match.id}`}
                        prefetch={true}
                        className="relative block w-full h-36 sm:h-40 rounded-xl overflow-hidden bg-black mb-4 ring-1 ring-white/[0.08] group-hover:ring-red-500/40 transition-all shadow-inner"
                      >
                        <MatchPoster
                          title={match.title}
                          imageUrl={match.image_url}
                          league={match.league}
                          category={match.category}
                          size="card"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-35 transition-opacity" />

                        <div className="absolute top-2.5 left-2.5 z-20">
                          {isDateConfirmed ? (
                            <span className="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md ring-1 ring-white/[0.14] text-[10px] font-sans text-white font-bold uppercase tracking-wider">
                              Oficial
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-amber-950/90 backdrop-blur-md ring-1 ring-amber-500/40 text-[10px] font-sans text-amber-300 font-bold uppercase tracking-wider flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              A confirmar
                            </span>
                          )}
                        </div>
                      </Link>

                      <div className="flex items-center justify-between mb-2.5 text-xs">
                        {isDateConfirmed && matchDate ? (
                          <div className="flex items-center gap-1.5 text-zinc-300 bg-white/[0.05] ring-1 ring-white/[0.07] px-2.5 py-1 rounded-full text-[11px] font-mono">
                            <Calendar className="w-3 h-3 text-red-400" />
                            <span>
                              {matchDate.toLocaleDateString('es-AR', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                timeZone: 'America/Argentina/Buenos_Aires',
                              })}{' '}
                              {matchDate.toLocaleTimeString('es-AR', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false,
                                timeZone: 'America/Argentina/Buenos_Aires',
                              })}{' '}
                              HS
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-amber-300 bg-amber-500/10 ring-1 ring-amber-500/25 px-2.5 py-1 rounded-full text-[11px] font-semibold">
                            <Clock className="w-3 h-3 text-amber-400" />
                            <span>Fecha a definir</span>
                          </div>
                        )}

                        <span className="text-[10px] font-sans font-bold text-red-400 uppercase tracking-wider">
                          En vivo
                        </span>
                      </div>

                      <h3 className="text-lg font-black text-white group-hover:text-red-400 transition-colors leading-snug mb-1">
                        {match.title}
                      </h3>
                      <p className="text-zinc-400 text-xs line-clamp-2 leading-relaxed mb-4 font-sans">
                        {match.description || 'Transmisión oficial para toda la hinchada.'}
                      </p>
                    </div>

                    <div className="pt-3.5 border-t border-white/[0.07] flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-sans text-zinc-500 block">
                          Tarifa pase
                        </span>
                        <span className="text-xl font-black font-mono text-white">
                          ${Number(match.price || 12000).toLocaleString('es-AR')}{' '}
                          <span className="text-xs text-red-400">ARS</span>
                        </span>
                      </div>

                      {hasAccess ? (
                        <Link
                          href={`/partido/${match.id}`}
                          prefetch={true}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-full font-bold text-xs tracking-wide transition-all duration-200 active:scale-95 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white shadow-[0_4px_16px_rgba(220,38,38,0.35)]"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Ver Partido</span>
                        </Link>
                      ) : isDateConfirmed ? (
                        <Link
                          href={`/partido/${match.id}`}
                          prefetch={true}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-full font-bold text-xs tracking-wide transition-all duration-200 active:scale-95 bg-white hover:bg-zinc-200 text-black shadow-sm"
                        >
                          <ShoppingCart className="w-3.5 h-3.5 text-red-600" />
                          <span>Comprar</span>
                        </Link>
                      ) : (
                        <Link
                          href={`/partido/${match.id}`}
                          prefetch={true}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-full font-semibold text-xs transition-all duration-200 bg-white/[0.04] ring-1 ring-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                        >
                          <Clock className="w-3 h-3" />
                          <span>A Confirmar</span>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Sponsors Oficiales */}
        <SponsorsStrip />

        {/* Banner Técnico Informativo */}
        <section className="bg-gradient-to-r from-[#111119] to-[#0c0c12] ring-1 ring-white/[0.08] rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <div className="w-11 h-11 rounded-2xl bg-red-500/10 ring-1 ring-red-500/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-red-400" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-white">
                Transmisiones encriptadas con Cloudflare Stream
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 font-sans leading-relaxed">
                Pase único por partido sin suscripción mensual obligatoria. Comprá con tu email o registrá tu cuenta.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="px-5 py-2.5 bg-white/[0.07] hover:bg-white/[0.12] text-white text-xs font-semibold rounded-full ring-1 ring-white/[0.12] transition-all"
            >
              Crear Cuenta Opcional
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
