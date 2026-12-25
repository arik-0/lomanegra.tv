'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Trophy,
  ArrowLeft,
  Calendar,
  Shield,
  Medal,
  ChevronRight,
  RefreshCw,
  Flame,
  CheckCircle2,
  Clock,
  Sparkles,
  Award,
} from 'lucide-react';
import {
  TournamentStandings,
  TorneoType,
  CategoriaType,
  DeporteType,
  FUTBOL_CATEGORIES,
  HOCKEY_CATEGORIES,
  defaultStandings,
  TeamStandingsRow,
  ZoneData,
  PlayoffMatch,
  GoleadorRow,
  getTeamLogo,
} from '@/lib/standingsStore';

export default function PosicionesPage() {
  const [standings, setStandings] = useState<TournamentStandings>(defaultStandings);
  const [loading, setLoading] = useState(false);

  // Selector general: 'liga-regional' vs 'primera-afa' (Bonus Promiedos)
  const [mainTab, setMainTab] = useState<'liga-regional' | 'primera-afa'>('liga-regional');

  // Estado para la API de Promiedos
  const [promiedosData, setPromiedosData] = useState<any>(null);
  const [promiedosLoading, setPromiedosLoading] = useState(false);
  const [promiedosGroup, setPromiedosGroup] = useState<string>('Grupo A');
  const [afaSubTab, setAfaSubTab] = useState<'zonas' | 'anual' | 'promedios'>('zonas');
  const [regionalTableTab, setRegionalTableTab] = useState<'zonas' | 'anual' | 'promedios'>('zonas');

  // Estado para filtro de Goleadores por categoría
  const [selectedGoleadorCategory, setSelectedGoleadorCategory] = useState<string>('Todas');

  // Estado para visualizador de Fixture oficial por Fechas
  const [selectedPublicRound, setSelectedPublicRound] = useState<string>('Fecha 1');
  const [selectedPublicZone, setSelectedPublicZone] = useState<string>('todas');

  const [selectedDeporte, setSelectedDeporte] = useState<DeporteType>('futbol');
  const [selectedYear, setSelectedYear] = useState<string>('2026');
  // Torneo por defecto según el mes: Apertura (feb-jul), Clausura (ago-ene)
  const [selectedTorneo, setSelectedTorneo] = useState<TorneoType>(() => {
    const month = new Date().getMonth() + 1; // 1=ene ... 12=dic
    return month >= 8 || month <= 1 ? 'clausura' : 'apertura';
  });
  const [selectedCategoria, setSelectedCategoria] = useState<CategoriaType>('mayor');
  const [isPlayoffOpen, setIsPlayoffOpen] = useState(true);

  const fetchPromiedos = async () => {
    setPromiedosLoading(true);
    try {
      const res = await fetch('/api/promiedos/primera');
      if (res.ok) {
        const data = await res.json();
        setPromiedosData(data);
      }
    } catch (err) {
      console.error('Error cargando Promiedos:', err);
    } finally {
      setPromiedosLoading(false);
    }
  };

  useEffect(() => {
    if (mainTab === 'primera-afa' && !promiedosData) {
      fetchPromiedos();
    }
  }, [mainTab, promiedosData]);

  useEffect(() => {
    let cancelled = false;
    async function loadStandings() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/standings?deporte=${selectedDeporte}&categoria=${selectedCategoria}&torneo=${selectedTorneo}`,
          { cache: 'no-store' }
        );
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && data.standings) {
            setStandings(data.standings);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Error cargando tablas:', err);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadStandings();
    // Resetear filtro de goleadores al cambiar deporte o categoría
    setSelectedGoleadorCategory('Todas');
    return () => {
      cancelled = true;
    };
  }, [selectedDeporte, selectedCategoria, selectedTorneo]);

  const categoryLabels: Record<string, string> = {
    mayor: 'Primera División',
    reserva: 'Reserva',
    senior: 'Fútbol Senior',
    reserva_30: 'Reserva +30',
    tercera: 'Tercera División',
    cuarta: 'Cuarta División',
    quinta: 'Quinta División',
    primera_hockey: 'Primera División',
    sub19_hockey: 'Sub-19',
    sub16_hockey: 'Sub-16',
    sub13_hockey: 'Sub-13',
    mas30_hockey: '+30',
    reserva_hockey: 'Reserva',
    sub18_hockey: 'Sub-18',
    sub14_hockey: 'Sub-14',
    sub12_hockey: 'Sub-12',
  };

  // Unificación de todos los equipos de la liga para Tabla Anual y Promedios
  const allTeamsAnnual = useMemo(() => {
    const teamsMap = new Map<string, TeamStandingsRow & { zoneName: string }>();

    if (!standings || !Array.isArray(standings.zones)) {
      return [];
    }

    for (const zone of standings.zones) {
      if (!zone || !Array.isArray(zone.teams)) continue;
      for (const team of zone.teams) {
        if (!team || !team.name) continue;
        const existing = teamsMap.get(team.name);
        if (existing) {
          existing.pts = (existing.pts || 0) + (team.pts || 0);
          existing.pj = (existing.pj || 0) + (team.pj || 0);
          existing.pg = (existing.pg || 0) + (team.pg || 0);
          existing.pe = (existing.pe || 0) + (team.pe || 0);
          existing.pp = (existing.pp || 0) + (team.pp || 0);
          existing.gf = (existing.gf || 0) + (team.gf || 0);
          existing.gc = (existing.gc || 0) + (team.gc || 0);
          existing.dif = (existing.gf || 0) - (existing.gc || 0);
        } else {
          teamsMap.set(team.name, {
            ...team,
            pts: team.pts || 0,
            pj: team.pj || 0,
            pg: team.pg || 0,
            pe: team.pe || 0,
            pp: team.pp || 0,
            gf: team.gf || 0,
            gc: team.gc || 0,
            dif: (team.gf || 0) - (team.gc || 0),
            zoneName: zone.name || 'Zona',
          });
        }
      }
    }

    const list = Array.from(teamsMap.values());
    list.sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.dif !== a.dif) return b.dif - a.dif;
      if (b.gf !== a.gf) return b.gf - a.gf;
      if (a.pj !== b.pj) return a.pj - b.pj;
      return a.name.localeCompare(b.name);
    });

    return list.map((t, idx) => ({
      ...t,
      pos: idx + 1,
      qualified: idx < 8,
    }));
  }, [standings?.zones]);

  const allTeamsPromedios = useMemo(() => {
    const list = allTeamsAnnual.map((t) => {
      const promedio = t.pj > 0 ? t.pts / t.pj : 0;
      return {
        ...t,
        promedio: promedio.toFixed(3),
        promedioNum: promedio,
      };
    });

    list.sort((a, b) => {
      if (b.promedioNum !== a.promedioNum) return b.promedioNum - a.promedioNum;
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.dif !== a.dif) return b.dif - a.dif;
      return a.name.localeCompare(b.name);
    });

    return list.map((t, idx) => ({
      ...t,
      pos: idx + 1,
    }));
  }, [allTeamsAnnual]);

  // Llaves de Play-offs: 16avos, 8vos, Cuartos, Semis y Final
  const currentPlayoffs = standings?.playoffs || [];
  const dieciseisMatches = currentPlayoffs.filter((m) => m?.round === '16avos');
  const octavosMatches = currentPlayoffs.filter((m) => m?.round === '8vos');
  const cuartosMatches = currentPlayoffs.filter((m) => m?.round === 'cuartos');
  const semiMatches = currentPlayoffs.filter((m) => m?.round === 'semifinal');
  const finalMatch = currentPlayoffs.find((m) => m?.round === 'final');

  // Fechas del torneo ordenadas (Fecha 1 a Fecha 9)
  const allTournamentRounds = Array.from(
    new Set(
      (standings?.zones || []).flatMap((z) => (z?.fixtures || []).map((f) => f?.roundName || 'Fecha 1'))
    )
  ).sort((a, b) => {
    const numA = parseInt(a.replace(/\D/g, '')) || 0;
    const numB = parseInt(b.replace(/\D/g, '')) || 0;
    return numA - numB;
  });

  return (
    <main className="relative min-h-screen bg-[#07070b] text-white px-3 py-6 sm:px-6 lg:px-8 overflow-x-clip">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] stadium-glow -z-0" />
      <div className="relative z-10 max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* ============================================================================== */}
        {/* SELECTOR MAESTRO: LIGA DEPORTIVA DEL SUR (BYD) VS BONUS PRIMERA DIVISIÓN AFA   */}
        {/* ============================================================================== */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-1.5 rounded-full bg-[#0e0e15]/90 backdrop-blur-md ring-1 ring-white/[0.08] shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setMainTab('liga-regional')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold tracking-wide transition-all ${
                mainTab === 'liga-regional'
                  ? 'bg-gradient-to-r from-red-600 to-red-500 text-white shadow-[0_6px_20px_rgba(220,38,38,0.35)]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Tablas Lomonegras</span>
            </button>

            <button
              onClick={() => setMainTab('primera-afa')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold tracking-wide transition-all ${
                mainTab === 'primera-afa'
                  ? 'bg-emerald-500 text-black font-black shadow-lg shadow-emerald-950/60'
                  : 'text-emerald-400 hover:text-white hover:bg-emerald-950/30'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>★ Bonus: Primera División AFA</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 px-3 text-[11px] text-zinc-400 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Actualizaciones en directo</span>
          </div>
        </div>

        {mainTab === 'liga-regional' && (
          <>
            {/* ============================================================================== */}
            {/* 1. CABECERA Y SELECTORES PRINCIPALES (AÑO, TORNEO, CATEGORÍA)                */}
            {/* ============================================================================== */}
            <div className="bg-gradient-to-br from-[#12121b] via-[#0d0d14] to-[#0a0a10] ring-1 ring-white/[0.09] rounded-[28px] p-5 sm:p-7 shadow-[0_20px_50px_rgba(0,0,0,0.55)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-red-500" />
                <span>Volver a la transmisión en vivo</span>
              </Link>
              <div className="text-[10px] uppercase tracking-[0.25em] text-red-500 font-bold">
                {selectedDeporte === 'futbol'
                  ? 'LIGA DEPORTIVA DEL SUR // BYD'
                  : 'LIGA DE CLUBES UNIDOS POR EL HOCKEY (LCUH) // BYD'}
              </div>
              <div className="flex items-center gap-3.5 mt-2">
                <div className="w-11 h-11 sm:w-13 sm:h-13 relative shrink-0">
                  <Image
                    src="/logo-pasion-lomonegra.png"
                    alt="Pasión Lomonegra"
                    width={48}
                    height={48}
                    className="object-contain"
                    priority
                  />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-4xl font-black text-white uppercase tracking-tight flex items-center gap-3">
                    <span>Tablas & Play-Offs</span>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 bg-red-950/70 border border-red-800 text-red-400 rounded-md">
                      OFICIAL 2026
                    </span>
                  </h1>
                </div>
              </div>
            </div>

            {/* Selectores Superiores: AÑO + PRIMERO / SEGUNDO (Según boceto) */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Selector de Año */}
              <div className="flex items-center gap-1.5 bg-white/[0.05] ring-1 ring-white/[0.09] rounded-full px-3.5 py-2 text-xs">
                <Calendar className="w-3.5 h-3.5 text-red-500" />
                <span className="text-zinc-500 text-[10px] uppercase font-bold">Año:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  aria-label="Seleccionar año de torneo"
                  className="bg-transparent text-white font-bold text-xs focus:outline-none cursor-pointer"
                >
                  <option value="2026" className="bg-zinc-900 text-white">2026</option>
                  <option value="2025" className="bg-zinc-900 text-white">2025</option>
                </select>
              </div>

              {/* Selector Torneo Apertura vs Torneo Clausura */}
              <div className="flex items-center p-1 rounded-full bg-white/[0.05] ring-1 ring-white/[0.09]">
                <button
                  onClick={() => setSelectedTorneo('apertura')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition ${
                    selectedTorneo === 'apertura' || selectedTorneo === 'primer'
                      ? 'bg-red-600 text-white shadow-md shadow-red-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Apertura
                </button>
                <button
                  onClick={() => setSelectedTorneo('clausura')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition ${
                    selectedTorneo === 'clausura' || selectedTorneo === 'segundo'
                      ? 'bg-red-600 text-white shadow-md shadow-red-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Clausura
                </button>
              </div>
            </div>
          </div>

          {/* Selector de Deporte: FÚTBOL vs HOCKEY */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 p-1 rounded-full bg-white/[0.05] ring-1 ring-white/[0.09] w-fit">
              <button
                onClick={() => {
                  setSelectedDeporte('futbol');
                  setSelectedCategoria('mayor');
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                  selectedDeporte === 'futbol'
                    ? 'bg-red-600 text-white shadow-md shadow-red-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>⚽</span>
                <span>Fútbol</span>
              </button>
              <button
                onClick={() => {
                  setSelectedDeporte('hockey');
                  setSelectedCategoria('primera_hockey');
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                  selectedDeporte === 'hockey'
                    ? 'bg-amber-500 text-black font-black shadow-md shadow-amber-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>🏑</span>
                <span>Hockey</span>
              </button>
            </div>

            <div className="text-[10px] text-zinc-400 font-mono">
              Disciplina: <span className="text-white font-bold">{selectedDeporte === 'futbol' ? 'Fútbol' : 'Hockey'}</span> &bull; {categoryLabels[selectedCategoria]}
            </div>
          </div>

          {/* Selector Horizontal de Categorías dinámico según deporte */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {(selectedDeporte === 'futbol' ? FUTBOL_CATEGORIES : HOCKEY_CATEGORIES).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategoria(cat.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition uppercase tracking-wider border ${
                  selectedCategoria === cat.id
                    ? 'bg-white text-black border-white shadow-md font-black'
                    : 'bg-[#181922] text-zinc-400 border-zinc-800/80 hover:border-zinc-700 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* ============================================================================== */}
        {/* 2. SECCIÓN 1 DEL BOCETO: TABLAS (PUEDEN SER POR ZONAS)                       */}
        {/* ============================================================================== */}
        {/* ============================================================================== */}
        {/* 2. SECCIÓN 1 DEL BOCETO: TABLAS (PUEDEN SER POR ZONAS)                       */}
        {/* ============================================================================== */}
        <section className="space-y-6">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-red-950/60 border border-red-800/70 flex items-center justify-center text-red-500">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight uppercase">
                  Tablas de Posiciones {(standings?.zones?.length || 0) > 1 ? '(Por Zonas)' : ''}
                </h2>
                <div className="text-[10px] text-zinc-400">
                  {categoryLabels[selectedCategoria] || selectedCategoria} &bull; {selectedDeporte === 'futbol' ? (selectedTorneo === 'clausura' || selectedTorneo === 'segundo' ? 'Torneo Clausura' : 'Torneo Apertura') : 'Torneo 2026'} {selectedYear}
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-[10px] font-mono text-zinc-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
              <span>Clasifican a Play-Offs</span>
            </div>
          </div>

          {/* Grid de Tablas por Zonas (Zona A, Zona B, Zona C) */}
          <div className={`grid grid-cols-1 ${(standings?.zones?.length || 0) === 3 ? 'xl:grid-cols-3 md:grid-cols-2' : (standings?.zones?.length || 0) > 1 ? 'lg:grid-cols-2' : ''} gap-6`}>
            {(standings?.zones || []).map((zone) => (
              <div
                key={zone.id}
                className="bg-[#12131a] border border-zinc-800/90 rounded-3xl p-4 sm:p-5 shadow-xl overflow-hidden"
              >
                {/* Título de Zona */}
                <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-zinc-800/80">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    <h3 className="text-base font-black text-white uppercase tracking-wider">
                      {zone.name}
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold text-zinc-500 uppercase">
                    {zone.teams.length} Equipos
                  </span>
                </div>

                {/* Tabla Estilo Promiedos.com.ar */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800/90 text-zinc-500 text-[10px] uppercase font-bold tracking-wider">
                        <th className="py-2.5 px-2 w-10 text-center">#</th>
                        <th className="py-2.5 px-2 min-w-[150px]">Equipo</th>
                        <th className="py-2.5 px-1.5 text-center w-11 text-white font-black">PTS</th>
                        <th className="py-2.5 px-1.5 text-center w-9">PJ</th>
                        <th className="py-2.5 px-1.5 text-center w-9">PG</th>
                        <th className="py-2.5 px-1.5 text-center w-9">PE</th>
                        <th className="py-2.5 px-1.5 text-center w-9">PP</th>
                        <th className="py-2.5 px-1.5 text-center w-9 hidden sm:table-cell">GF</th>
                        <th className="py-2.5 px-1.5 text-center w-9 hidden sm:table-cell">GC</th>
                        <th className="py-2.5 px-1.5 text-center w-10">DIF</th>
                        <th className="py-2.5 px-2 text-center w-24 hidden md:table-cell">Forma</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/50">
                      {zone.teams.map((team, idx) => (
                        <tr
                          key={team.id || idx}
                          className={`transition-colors ${
                            team.isBlancoYNegro
                              ? 'bg-red-950/25 font-bold hover:bg-red-950/40'
                              : 'hover:bg-zinc-800/30'
                          }`}
                        >
                          {/* Posición con barra de clasificación estilo Promiedos */}
                          <td className="py-2.5 px-2 text-center font-bold relative">
                            {team.qualified && (
                              <span className="absolute left-0 top-1 bottom-1 w-1 bg-emerald-500 rounded-r" />
                            )}
                            <span className={team.qualified ? 'text-emerald-400 font-black' : 'text-zinc-500'}>
                              {team.pos}
                            </span>
                          </td>

                          {/* Escudo y Nombre */}
                          <td className="py-2.5 px-2">
                            <div className="flex items-center gap-2">
                              {getTeamLogo(team.name, team.logoUrl) ? (
                                <div className="w-5 h-5 relative shrink-0">
                                  <Image
                                    src={getTeamLogo(team.name, team.logoUrl)}
                                    alt={team.name}
                                    fill
                                    className="object-contain"
                                    unoptimized
                                  />
                                </div>
                              ) : (
                                <div className="w-4 h-4 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-[8px] text-zinc-400 shrink-0">
                                  <Shield className="w-2.5 h-2.5" />
                                </div>
                              )}
                              <span
                                className={`truncate ${
                                  team.isBlancoYNegro
                                    ? 'text-white font-black text-xs sm:text-sm'
                                    : 'text-zinc-300 text-xs'
                                }`}
                              >
                                {team.name}
                              </span>
                            </div>
                          </td>

                          {/* PTS (Destacado Promiedos) */}
                          <td className="py-2.5 px-1.5 text-center font-mono font-black text-sm text-white bg-white/[0.02]">
                            {team.pts}
                          </td>

                          {/* PJ, PG, PE, PP */}
                          <td className="py-2.5 px-1.5 text-center text-zinc-400">{team.pj}</td>
                          <td className="py-2.5 px-1.5 text-center text-zinc-400">{team.pg}</td>
                          <td className="py-2.5 px-1.5 text-center text-zinc-400">{team.pe}</td>
                          <td className="py-2.5 px-1.5 text-center text-zinc-400">{team.pp}</td>

                          {/* GF, GC */}
                          <td className="py-2.5 px-1.5 text-center text-zinc-500 hidden sm:table-cell">{team.gf}</td>
                          <td className="py-2.5 px-1.5 text-center text-zinc-500 hidden sm:table-cell">{team.gc}</td>

                          {/* DIF */}
                          <td className="py-2.5 px-1.5 text-center font-bold">
                            <span className={team.dif > 0 ? 'text-emerald-400' : team.dif < 0 ? 'text-red-400' : 'text-zinc-500'}>
                              {team.dif > 0 ? `+${team.dif}` : team.dif}
                            </span>
                          </td>

                          {/* Forma (Últimos 5) */}
                          <td className="py-2.5 px-2 text-center hidden md:table-cell">
                            <div className="flex items-center justify-center gap-1">
                              {(team.form || []).map((f, fIdx) => (
                                <span
                                  key={fIdx}
                                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px] font-black uppercase text-white ${
                                    f === 'W'
                                      ? 'bg-emerald-600'
                                      : f === 'D'
                                      ? 'bg-amber-600'
                                      : 'bg-red-600'
                                  }`}
                                  title={f === 'W' ? 'Victoria' : f === 'D' ? 'Empate' : 'Derrota'}
                                >
                                  {f === 'W' ? 'G' : f === 'D' ? 'E' : 'P'}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Leyenda al pie */}
                <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-500">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                    <span>
                      Puestos 1 al {zone.teams.filter((t) => t.qualified).length || zone.qualificationQuota || 4} clasifican a Play-Offs
                    </span>
                  </div>
                  <span>PJ: Partidos Jugados &bull; DIF: Diferencia de Gol</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ============================================================================== */}
        {/* SECCIÓN FIXTURE OFICIAL POR FECHAS (CALENDARIO COMPLETO ESTILO PROMIEDOS)       */}
        {/* ============================================================================== */}
        {allTournamentRounds.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-950/60 border border-emerald-800/70 flex items-center justify-center text-emerald-400">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight uppercase flex items-center gap-2">
                    <span>Fixture Oficial por Fechas</span>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold">
                      {allTournamentRounds.length} Fechas
                    </span>
                  </h2>
                  <div className="text-[10px] text-zinc-400">
                    Cronograma oficial, resultados en vivo y fechas completadas del campeonato
                  </div>
                </div>
              </div>

              {/* Selector de Zona para el Fixture */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#12131a] border border-zinc-800 self-start sm:self-auto text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedPublicZone('todas')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition text-[11px] ${
                    selectedPublicZone === 'todas'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Todas las Zonas
                </button>
                {(standings?.zones || []).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setSelectedPublicZone(z.id)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition text-[11px] ${
                      selectedPublicZone === z.id
                        ? 'bg-red-600 text-white shadow'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {z.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Pestañas de Fechas estilo carrusel interactivo */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
              {allTournamentRounds.map((roundName) => {
                const isSelected = selectedPublicRound === roundName;
                return (
                  <button
                    key={roundName}
                    type="button"
                    onClick={() => setSelectedPublicRound(roundName)}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider shrink-0 transition ${
                      isSelected
                        ? 'bg-gradient-to-r from-red-600 to-red-700 text-white shadow-lg shadow-red-950/60 border border-red-500'
                        : 'bg-[#12131a] text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800'
                    }`}
                  >
                    {roundName}
                  </button>
                );
              })}
            </div>

            {/* Partidos de la Fecha Seleccionada */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(standings?.zones || [])
                .filter((z) => selectedPublicZone === 'todas' || z.id === selectedPublicZone)
                .map((zone) => {
                  const matchesInRound = (zone.fixtures || []).filter(
                    (f) => (f.roundName || 'Fecha 1') === selectedPublicRound
                  );

                  return (
                    <div
                      key={zone.id}
                      className="bg-[#12131a] border border-zinc-800/90 rounded-2xl p-4 shadow-xl space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
                        <span className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-1.5 flex-wrap">
                          <Shield className="w-3.5 h-3.5" />
                          {zone.name} &bull; {selectedPublicRound}
                          {(selectedPublicRound === 'Fecha 4' || selectedPublicRound === 'Fecha 9') && (
                            <span className="text-[10px] bg-red-950/80 text-red-400 border border-red-800/80 px-2 py-0.5 rounded-full font-bold normal-case tracking-normal">
                              Jornada de Clásicos Interzonales
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] text-zinc-500 font-mono">
                          {matchesInRound.length} Partidos
                        </span>
                      </div>

                      {matchesInRound.length === 0 ? (
                        <div className="py-6 text-center text-zinc-500 text-xs border border-dashed border-zinc-800 rounded-xl">
                          No hay partidos programados para {selectedPublicRound} en {zone.name}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {matchesInRound.map((m) => {
                            const isPlayed =
                              m.homeGoals !== null &&
                              m.awayGoals !== null &&
                              !isNaN(Number(m.homeGoals)) &&
                              !isNaN(Number(m.awayGoals));
                            const homeWon = isPlayed && Number(m.homeGoals) > Number(m.awayGoals);
                            const awayWon = isPlayed && Number(m.awayGoals) > Number(m.homeGoals);

                            return (
                              <div
                                key={m.id}
                                className="bg-[#161722] border border-zinc-800/80 hover:border-zinc-700 rounded-xl p-3 transition space-y-2"
                              >
                                <div className="flex items-center justify-between text-[9px] text-zinc-500 font-bold uppercase">
                                  <span className="flex items-center gap-1.5">
                                    <span>{selectedPublicRound}</span>
                                    {m.date && (
                                      <span className="text-amber-400/90 font-semibold lowercase tracking-normal">
                                        • {m.date}
                                      </span>
                                    )}
                                  </span>
                                  {isPlayed ? (
                                    <span className="text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded font-black">
                                      Finalizado
                                    </span>
                                  ) : (
                                    <span className="text-zinc-400 bg-zinc-800/60 border border-zinc-700/60 px-1.5 py-0.5 rounded">
                                      Programado
                                    </span>
                                  )}
                                </div>

                                <div className="grid grid-cols-12 items-center gap-2">
                                  {/* Local */}
                                  <div className="col-span-5 flex items-center justify-end gap-2 text-right">
                                    <span
                                      className={`text-xs truncate ${
                                        homeWon
                                          ? 'text-white font-black'
                                          : m.homeTeamName.toLowerCase().includes('blanco y negro')
                                          ? 'text-white font-black'
                                          : 'text-zinc-300 font-medium'
                                      }`}
                                    >
                                      {m.homeTeamName}
                                    </span>
                                    <div className="w-5 h-5 relative shrink-0 flex items-center justify-center">
                                      {getTeamLogo(m.homeTeamName) ? (
                                        <Image
                                          src={getTeamLogo(m.homeTeamName)}
                                          alt={m.homeTeamName}
                                          fill
                                          className="object-contain"
                                          unoptimized
                                        />
                                      ) : (
                                        <Shield className="w-3.5 h-3.5 text-zinc-600" />
                                      )}
                                    </div>
                                  </div>

                                  {/* Marcador */}
                                  <div className="col-span-2 flex items-center justify-center font-mono">
                                    {isPlayed ? (
                                      <div className="px-2 py-1 rounded bg-black/60 border border-zinc-700 text-xs font-black text-white flex items-center gap-1.5 shadow-inner">
                                        <span className={homeWon ? 'text-emerald-400' : 'text-white'}>
                                          {m.homeGoals}
                                        </span>
                                        <span className="text-zinc-500">-</span>
                                        <span className={awayWon ? 'text-emerald-400' : 'text-white'}>
                                          {m.awayGoals}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-[10px] font-black uppercase text-zinc-500 px-2 py-1 rounded bg-zinc-900 border border-zinc-800">
                                        VS
                                      </span>
                                    )}
                                  </div>

                                  {/* Visitante */}
                                  <div className="col-span-5 flex items-center justify-start gap-2 text-left">
                                    <div className="w-5 h-5 relative shrink-0 flex items-center justify-center">
                                      {getTeamLogo(m.awayTeamName) ? (
                                        <Image
                                          src={getTeamLogo(m.awayTeamName)}
                                          alt={m.awayTeamName}
                                          fill
                                          className="object-contain"
                                          unoptimized
                                        />
                                      ) : (
                                        <Shield className="w-3.5 h-3.5 text-zinc-600" />
                                      )}
                                    </div>
                                    <span
                                      className={`text-xs truncate ${
                                        awayWon
                                          ? 'text-white font-black'
                                          : m.awayTeamName.toLowerCase().includes('blanco y negro')
                                          ? 'text-white font-black'
                                          : 'text-zinc-300 font-medium'
                                      }`}
                                    >
                                      {m.awayTeamName}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {/* ============================================================================== */}
        {/* 3. SECCIÓN 2 DEL BOCETO: PLAY OFFS (SISTEMA DE LLAVES / BRACKETS)             */}
        {/* ============================================================================== */}
        <section className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => setIsPlayoffOpen((prev) => !prev)}
              className="flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-950/60 border border-amber-800/70 flex items-center justify-center text-amber-500 group-hover:scale-105 transition-transform">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight uppercase flex items-center gap-2">
                  <span>Play-Offs // Llaves Eliminatorias</span>
                  <span className="text-xs font-mono font-bold text-amber-400 bg-amber-950/60 border border-amber-800/80 px-2 py-0.5 rounded-md">
                    {isPlayoffOpen ? '▼ Plegar' : '▶ Desplegar'}
                  </span>
                </h2>
                <div className="text-[10px] text-zinc-400">
                  Cruces eliminatorios calculados desde la tabla de posiciones &bull; Clic para {isPlayoffOpen ? 'ocultar' : 'mostrar'}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setIsPlayoffOpen((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-bold transition flex items-center gap-1.5"
              >
                <span>{isPlayoffOpen ? 'Ocultar Cuadro' : 'Ver Cuadro Completo'}</span>
              </button>
            </div>
          </div>

          {isPlayoffOpen && (
            <div className="bg-[#12131a] border border-zinc-800/90 rounded-3xl p-5 sm:p-7 shadow-xl overflow-x-auto transition-all">
            {/* Diagrama de Llaves Interactivo */}
            <div className={`min-w-[760px] grid ${
              dieciseisMatches.length > 0
                ? 'grid-cols-5'
                : octavosMatches.length > 0
                ? 'grid-cols-4'
                : 'grid-cols-3'
            } gap-6 relative`}>
              {/* COLUMNA 16AVOS DE FINAL (SI EXISTEN) */}
              {dieciseisMatches.length > 0 && (
                <div className="space-y-4">
                  <div className="text-xs font-black uppercase tracking-wider text-zinc-400 border-b border-zinc-800 pb-2 flex items-center justify-between">
                    <span>16avos de Final</span>
                    <span className="text-[9px] text-emerald-400 font-bold">{dieciseisMatches.length} Cruces</span>
                  </div>

                  <div className="space-y-3">
                    {dieciseisMatches.map((m) => (
                      <div
                        key={m.id}
                        className="bg-[#161722] border border-zinc-800 rounded-xl p-3 shadow-md hover:border-zinc-700 transition"
                      >
                        <div className="flex items-center justify-between text-[9px] font-bold mb-1.5 uppercase">
                          <span className="text-amber-400">{m.title}</span>
                          <span className="text-zinc-500">{m.dateInfo || (m.score1 !== null ? 'Finalizado' : 'A disputarse')}</span>
                        </div>

                        {/* Equipo 1 */}
                        <div className={`flex items-center justify-between py-1 px-1.5 rounded ${m.winner === 1 ? 'bg-zinc-800/70 font-black text-white' : 'text-zinc-400'}`}>
                          <div className="flex items-center gap-1.5 truncate">
                            {getTeamLogo(m.team1) && (
                              <div className="w-4 h-4 relative shrink-0">
                                <Image src={getTeamLogo(m.team1)} alt={m.team1} fill className="object-contain" unoptimized />
                              </div>
                            )}
                            <span className="text-xs truncate">{m.team1}</span>
                          </div>
                          <span className={`text-xs font-mono font-bold ${m.winner === 1 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                            {m.score1 !== null ? m.score1 : '-'}
                          </span>
                        </div>

                        {/* Equipo 2 */}
                        <div className={`flex items-center justify-between py-1 px-1.5 rounded mt-0.5 ${m.winner === 2 ? 'bg-zinc-800/70 font-black text-white' : 'text-zinc-400'}`}>
                          <div className="flex items-center gap-1.5 truncate">
                            {getTeamLogo(m.team2) && (
                              <div className="w-4 h-4 relative shrink-0">
                                <Image src={getTeamLogo(m.team2)} alt={m.team2} fill className="object-contain" unoptimized />
                              </div>
                            )}
                            <span className="text-xs truncate">{m.team2}</span>
                          </div>
                          <span className={`text-xs font-mono font-bold ${m.winner === 2 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                            {m.score2 !== null ? m.score2 : '-'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* COLUMNA OCTAVOS DE FINAL (SI EXISTEN) */}
              {octavosMatches.length > 0 && (
                <div className="space-y-4">
                  <div className="text-xs font-black uppercase tracking-wider text-zinc-400 border-b border-zinc-800 pb-2 flex items-center justify-between">
                    <span>Octavos de Final</span>
                    <span className="text-[9px] text-emerald-400 font-bold">{octavosMatches.length} Cruces</span>
                  </div>

                  <div className="space-y-3">
                    {octavosMatches.map((m) => (
                      <div
                        key={m.id}
                        className="bg-[#161722] border border-zinc-800 rounded-xl p-3 shadow-md hover:border-zinc-700 transition"
                      >
                        <div className="flex items-center justify-between text-[9px] font-bold mb-1.5 uppercase">
                          <span className="text-amber-400">{m.title}</span>
                          <span className="text-zinc-500">{m.dateInfo || (m.score1 !== null ? 'Finalizado' : 'A disputarse')}</span>
                        </div>

                        {/* Equipo 1 */}
                        <div className={`flex items-center justify-between py-1 px-1.5 rounded ${m.winner === 1 ? 'bg-zinc-800/70 font-black text-white' : 'text-zinc-400'}`}>
                          <div className="flex items-center gap-1.5 truncate">
                            {getTeamLogo(m.team1) && (
                              <div className="w-4 h-4 relative shrink-0">
                                <Image src={getTeamLogo(m.team1)!} alt={m.team1} fill className="object-contain" unoptimized />
                              </div>
                            )}
                            <span className="text-xs truncate">{m.team1 || m.seed1 || 'A definir'}</span>
                          </div>
                          <span className={`text-xs font-mono font-bold ${m.winner === 1 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                            {m.score1 !== null ? m.score1 : '-'}
                          </span>
                        </div>

                        {/* Equipo 2 */}
                        <div className={`flex items-center justify-between py-1 px-1.5 rounded mt-0.5 ${m.winner === 2 ? 'bg-zinc-800/70 font-black text-white' : 'text-zinc-400'}`}>
                          <div className="flex items-center gap-1.5 truncate">
                            {getTeamLogo(m.team2) && (
                              <div className="w-4 h-4 relative shrink-0">
                                <Image src={getTeamLogo(m.team2)!} alt={m.team2} fill className="object-contain" unoptimized />
                              </div>
                            )}
                            <span className="text-xs truncate">{m.team2 || m.seed2 || 'A definir'}</span>
                          </div>
                          <span className={`text-xs font-mono font-bold ${m.winner === 2 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                            {m.score2 !== null ? m.score2 : '-'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* COLUMNA 1: CUARTOS DE FINAL */}
              <div className="space-y-4">
                <div className="text-xs font-black uppercase tracking-wider text-zinc-400 border-b border-zinc-800 pb-2 flex items-center justify-between">
                  <span>Cuartos de Final</span>
                  <span className="text-[9px] text-emerald-400 font-bold">Cruces por Tabla</span>
                </div>

                <div className="space-y-3">
                  {cuartosMatches.map((m) => (
                    <div
                      key={m.id}
                      className="bg-[#161722] border border-zinc-800 rounded-xl p-3 shadow-md hover:border-zinc-700 transition"
                    >
                      <div className="flex items-center justify-between text-[9px] font-bold mb-1.5 uppercase">
                        <span className="text-amber-400">{m.title}</span>
                        <span className="text-zinc-500">{m.dateInfo || (m.score1 !== null ? 'Finalizado' : 'A disputarse')}</span>
                      </div>

                      {/* Equipo 1 */}
                      <div className={`flex items-center justify-between py-1 px-1.5 rounded ${m.winner === 1 ? 'bg-zinc-800/70 font-black text-white' : 'text-zinc-400'}`}>
                        <div className="flex items-center gap-1.5 truncate">
                          {getTeamLogo(m.team1) && (
                            <div className="w-4 h-4 relative shrink-0">
                              <Image src={getTeamLogo(m.team1)!} alt={m.team1} fill className="object-contain" unoptimized />
                            </div>
                          )}
                          <span className="text-xs truncate">{m.team1 || m.seed1 || 'A definir'}</span>
                        </div>
                        <span className={`text-xs font-mono font-bold ${m.winner === 1 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                          {m.score1 !== null ? m.score1 : '-'}
                        </span>
                      </div>

                      {/* Equipo 2 */}
                      <div className={`flex items-center justify-between py-1 px-1.5 rounded mt-0.5 ${m.winner === 2 ? 'bg-zinc-800/70 font-black text-white' : 'text-zinc-400'}`}>
                        <div className="flex items-center gap-1.5 truncate">
                          {getTeamLogo(m.team2) && (
                            <div className="w-4 h-4 relative shrink-0">
                              <Image src={getTeamLogo(m.team2)!} alt={m.team2} fill className="object-contain" unoptimized />
                            </div>
                          )}
                          <span className="text-xs truncate">{m.team2 || m.seed2 || 'A definir'}</span>
                        </div>
                        <span className={`text-xs font-mono font-bold ${m.winner === 2 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                          {m.score2 !== null ? m.score2 : '-'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* COLUMNA 2: SEMIFINALES */}
              <div className="space-y-4 flex flex-col justify-center">
                <div className="text-xs font-black uppercase tracking-wider text-zinc-400 border-b border-zinc-800 pb-2 flex items-center justify-between">
                  <span>Semifinales</span>
                  <span className="text-[9px] text-zinc-500">2 Cruces</span>
                </div>

                <div className="space-y-8 my-auto">
                  {semiMatches.map((m) => (
                    <div
                      key={m.id}
                      className="bg-[#161722] border border-zinc-800 rounded-xl p-3.5 shadow-lg hover:border-amber-500/40 transition"
                    >
                      <div className="flex items-center justify-between text-[9px] text-zinc-500 font-bold mb-1.5 uppercase">
                        <span>{m.title}</span>
                        <span>{m.dateInfo || 'En juego'}</span>
                      </div>

                      {/* Equipo 1 */}
                      <div className={`flex items-center justify-between py-1 px-1.5 rounded ${m.winner === 1 ? 'bg-zinc-800/70 font-black text-white' : 'text-zinc-400'}`}>
                        <div className="flex items-center gap-1.5 truncate">
                          {getTeamLogo(m.team1) && (
                            <div className="w-4 h-4 relative shrink-0">
                              <Image src={getTeamLogo(m.team1)!} alt={m.team1} fill className="object-contain" unoptimized />
                            </div>
                          )}
                          <span className="text-xs truncate">{m.team1 || m.seed1 || 'A definir'}</span>
                        </div>
                        <span className={`text-xs font-mono font-bold ${m.winner === 1 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                          {m.score1 !== null ? m.score1 : '-'}
                        </span>
                      </div>

                      {/* Equipo 2 */}
                      <div className={`flex items-center justify-between py-1 px-1.5 rounded mt-0.5 ${m.winner === 2 ? 'bg-zinc-800/70 font-black text-white' : 'text-zinc-400'}`}>
                        <div className="flex items-center gap-1.5 truncate">
                          {getTeamLogo(m.team2) && (
                            <div className="w-4 h-4 relative shrink-0">
                              <Image src={getTeamLogo(m.team2)!} alt={m.team2} fill className="object-contain" unoptimized />
                            </div>
                          )}
                          <span className="text-xs truncate">{m.team2 || m.seed2 || 'A definir'}</span>
                        </div>
                        <span className={`text-xs font-mono font-bold ${m.winner === 2 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                          {m.score2 !== null ? m.score2 : '-'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* COLUMNA 3: GRAN FINAL */}
              <div className="space-y-4 flex flex-col justify-center">
                <div className="text-xs font-black uppercase tracking-wider text-amber-400 border-b border-zinc-800 pb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                    Gran Final
                  </span>
                </div>

                <div className="my-auto">
                  {finalMatch ? (
                    <div className="bg-gradient-to-br from-amber-950/30 via-[#181924] to-[#12131a] border-2 border-amber-500/60 rounded-2xl p-4 shadow-[0_8px_30px_rgba(245,158,11,0.15)] relative overflow-hidden">
                      {/* Equipo 1 */}
                      <div className="flex items-center justify-between py-2 px-2.5 rounded-xl bg-black/40 border border-white/[0.06] mb-2">
                        <div className="flex items-center gap-2 truncate">
                          {getTeamLogo(finalMatch.team1) ? (
                            <div className="w-6 h-6 relative shrink-0">
                              <Image src={getTeamLogo(finalMatch.team1)!} alt={finalMatch.team1} fill className="object-contain" unoptimized />
                            </div>
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400">
                              <Trophy className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <span className="text-xs font-black text-white truncate">
                            {finalMatch.team1 || finalMatch.seed1 || 'A definir'}
                          </span>
                        </div>
                        <span className="text-base font-mono font-black text-amber-400">
                          {finalMatch.score1 !== null ? finalMatch.score1 : '-'}
                        </span>
                      </div>

                      <div className="text-center text-[10px] font-bold text-zinc-500 my-1">
                        VS
                      </div>

                      {/* Equipo 2 */}
                      <div className="flex items-center justify-between py-2 px-2.5 rounded-xl bg-black/40 border border-white/[0.06] mb-3">
                        <div className="flex items-center gap-2 truncate">
                          {getTeamLogo(finalMatch.team2) ? (
                            <div className="w-6 h-6 relative shrink-0">
                              <Image src={getTeamLogo(finalMatch.team2)!} alt={finalMatch.team2} fill className="object-contain" unoptimized />
                            </div>
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400">
                              <Trophy className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <span className="text-xs font-black text-white truncate">
                            {finalMatch.team2 || finalMatch.seed2 || 'A definir'}
                          </span>
                        </div>
                        <span className="text-base font-mono font-black text-amber-400">
                          {finalMatch.score2 !== null ? finalMatch.score2 : '-'}
                        </span>
                      </div>

                      <div className="text-[10px] text-center text-zinc-400 font-mono bg-zinc-900/80 rounded-lg py-1.5 px-2 border border-zinc-800">
                        {finalMatch.dateInfo || 'Horario a confirmar'}
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 text-center text-zinc-500 text-xs border border-dashed border-zinc-800 rounded-2xl">
                      Cruces por disputarse
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          )}
        </section>
        {/* ============================================================================== */}
        {/* 4. SECCIÓN 3 DEL BOCETO: GOLEADORES DE LA TABLA SELECCIONADA                  */}
        {/* ============================================================================== */}
        {(standings?.goleadores || []).length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-red-950/60 border border-red-800/70 flex items-center justify-center text-red-500">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight uppercase flex items-center gap-2">
                  <span>Goleadores</span>
                  {selectedDeporte === 'futbol' && (
                    <div className="w-5 h-5 relative shrink-0 inline-block">
                      <Image src="/teams/blanco-y-negro.png" alt="Blanco y Negro" fill className="object-contain" />
                    </div>
                  )}
                </h2>
                <div className="text-[10px] text-zinc-400">
                  {selectedDeporte === 'futbol'
                    ? `Ranking de goleadores lomonegros • ${categoryLabels[selectedCategoria] || 'Primera División'}`
                    : `Ranking de goleadoras • ${categoryLabels[selectedCategoria] || selectedCategoria}`}
                </div>
              </div>
            </div>

            {/* Píldoras de filtro — solo para fútbol donde hay múltiples categorías en la misma tabla */}
            {selectedDeporte === 'futbol' && (() => {
              const rawCats = (standings?.goleadores || []).map((g) => g.category).filter(Boolean);
              const normalizedCats = Array.from(
                new Set(
                  rawCats.map((c) =>
                    c.toLowerCase().includes('mayor') || c.toLowerCase().includes('primera')
                      ? 'Primera'
                      : c.replace(' División', '').trim()
                  )
                )
              );
              if (normalizedCats.length <= 1) return null;
              const pills = ['Todas', ...normalizedCats];
              return (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {pills.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedGoleadorCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition uppercase tracking-wider border ${
                        selectedGoleadorCategory === cat
                          ? 'bg-red-600 text-white border-red-500 shadow-md shadow-red-950/60'
                          : 'bg-[#181922] text-zinc-400 border-zinc-800 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>

          <div className="bg-[#12131a] border border-zinc-800/90 rounded-3xl p-5 sm:p-7 shadow-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-zinc-800/90 text-zinc-500 text-[10px] uppercase font-bold tracking-wider">
                    <th className="py-2.5 px-3 w-12 text-center">#</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Jugador</th>
                    <th className="py-2.5 px-3 text-zinc-400">{selectedDeporte === 'hockey' ? 'Club' : 'División'}</th>
                    <th className="py-2.5 px-4 text-center w-28 text-white font-black bg-zinc-800/30">Goles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/50">
                  {(standings?.goleadores || [])
                    .filter((g) => {
                      if (selectedGoleadorCategory === 'Todas') return true;
                      const selCat = selectedGoleadorCategory.toLowerCase();
                      const gCat = (g?.category || '').toLowerCase();
                      if (selCat === 'primera' && (gCat.includes('primera') || gCat.includes('mayor'))) return true;
                      return gCat === selCat || gCat.includes(selCat);
                    })
                    .sort((a, b) => {
                      const diff = (Number(b.goals) || 0) - (Number(a.goals) || 0);
                      if (diff !== 0) return diff;
                      return (a.name || '').localeCompare(b.name || '');
                    })
                    .map((g, idx) => (
                      <tr
                        key={g.id || idx}
                        className={`hover:bg-zinc-800/30 transition-colors ${
                          idx === 0
                            ? 'bg-amber-950/15 border-l-4 border-l-amber-500'
                            : idx === 1
                            ? 'bg-zinc-900/40'
                            : ''
                        }`}
                      >
                        {/* Puesto */}
                        <td className="py-3 px-3 text-center font-black">
                          {idx === 0 ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/50 text-xs">
                              🥇
                            </span>
                          ) : idx === 1 ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-zinc-700/30 text-zinc-300 border border-zinc-600 text-xs">
                              🥈
                            </span>
                          ) : idx === 2 ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-900/30 text-amber-600 border border-amber-800 text-xs">
                              🥉
                            </span>
                          ) : (
                            <span className="text-zinc-500">{idx + 1}</span>
                          )}
                        </td>

                        {/* Jugador */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-white border border-black inline-block shrink-0" />
                            <span className="font-bold text-white text-xs sm:text-sm">
                              {g.name}
                            </span>
                          </div>
                        </td>

                        {/* División / Club */}
                        <td className="py-3 px-3 text-zinc-400 text-xs">
                          <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px]">
                            {g.category === 'Fútbol Mayor' ? 'Primera' : (g.category || 'Primera')}
                          </span>
                        </td>

                        {/* Goles */}
                        <td className="py-3 px-4 text-center font-mono font-black text-base text-red-400 bg-red-950/20">
                          {g.goals}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>

            </div>
          </div>
        </section>
        )}
      </>
    )}

    {/* ============================================================================== */}
    {/* VISTA 2: BONUS PRIMERA DIVISIÓN AFA (PROMIEDOS.COM.AR OFICIAL)                 */}
    {/* ============================================================================== */}
    {mainTab === 'primera-afa' && (
      <div className="space-y-6">
        {/* Cabecera Promiedos */}
        <div className="bg-[#12131a] border border-zinc-800/90 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-red-500" />
                <span>Volver a la transmisión en vivo</span>
              </Link>
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-emerald-400 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>LIGA PROFESIONAL DE FÚTBOL // AFA</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight flex items-center gap-3">
                <span>{promiedosData?.tournament || 'Torneo Clausura'} 2026</span>
                <span className="text-[10px] font-mono font-bold px-2.5 py-1 bg-emerald-950/80 border border-emerald-600 text-emerald-300 rounded-md">
                  AFA EN DIRECTO
                </span>
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={fetchPromiedos}
                disabled={promiedosLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#181922] border border-zinc-800 hover:border-zinc-700 text-zinc-300 text-xs font-bold transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${promiedosLoading ? 'animate-spin' : ''}`} />
                <span>Actualizar</span>
              </button>

              <div className="flex items-center p-1 rounded-xl bg-[#181922] border border-zinc-800">
                {[
                  { id: 'zonas', label: 'Zonas A y B' },
                  { id: 'anual', label: 'Tabla Anual' },
                  { id: 'promedios', label: 'Promedios' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setAfaSubTab(t.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition ${
                      afaSubTab === t.id
                        ? 'bg-emerald-500 text-black font-black shadow-md'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" />
              <span className="text-[11px]">
                {afaSubTab === 'zonas'
                  ? 'Puestos 1° al 8° de cada zona: Clasifican a Octavos de Final'
                  : afaSubTab === 'anual'
                  ? 'Tabla General Acumulada del Año 2026 (Copas Internacionales)'
                  : 'Tabla de Coeficientes y Permanencia'}
              </span>
            </div>

            <span className="text-[10px] text-zinc-500 font-mono hidden sm:inline">
              Fuente: AFA Oficial • Primera División
            </span>
          </div>
        </div>

        {/* CONTENIDO SEGÚN SUBTAB AFA */}
        {promiedosLoading && !promiedosData ? (
          <div className="p-12 text-center bg-[#12131a] border border-zinc-800 rounded-3xl">
            <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin mx-auto mb-3" />
            <p className="text-zinc-400 text-xs">Cargando estadísticas en vivo...</p>
          </div>
        ) : (
          <>
            {/* SUBTAB 1: ZONAS A Y B APILADAS UNA ARRIBA DE LA OTRA */}
            {afaSubTab === 'zonas' && (
              <div className="space-y-6">
                {(promiedosData?.tables || []).map((tbl: any) => (
                  <div key={tbl.name} className="bg-[#12131a] border border-zinc-800/90 rounded-3xl p-5 sm:p-7 shadow-xl space-y-4">
                    <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-emerald-500" />
                        <h2 className="text-lg font-black text-white uppercase tracking-wider">
                          {tbl.name} • {promiedosData?.league || 'Primera División'}
                        </h2>
                      </div>
                      <span className="text-[10px] text-zinc-500 font-mono">15 Equipos</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-mono">
                        <thead>
                          <tr className="border-b border-zinc-800/90 text-zinc-500 text-[10px] uppercase font-bold tracking-wider">
                            <th className="py-2.5 px-2 w-10 text-center">#</th>
                            <th className="py-2.5 px-3 min-w-[200px]">Equipo</th>
                            <th className="py-2.5 px-2 text-center w-12 text-white font-black bg-zinc-800/40">PTS</th>
                            <th className="py-2.5 px-2 text-center w-10">J</th>
                            <th className="py-2.5 px-2 text-center w-10">G</th>
                            <th className="py-2.5 px-2 text-center w-10">E</th>
                            <th className="py-2.5 px-2 text-center w-10">P</th>
                            <th className="py-2.5 px-2 text-center w-12">GF</th>
                            <th className="py-2.5 px-2 text-center w-12">GC</th>
                            <th className="py-2.5 px-2 text-center w-12 font-bold">+/-</th>
                            <th className="py-2.5 px-3 text-center min-w-[110px]">Últimas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/40">
                          {(tbl.rows || []).map((row: any) => (
                            <tr
                              key={row.teamId || row.teamName}
                              className={`hover:bg-zinc-800/40 transition-colors ${
                                row.pos <= 8 ? 'border-l-4 border-l-emerald-500' : 'border-l-4 border-l-transparent'
                              }`}
                            >
                              <td className="py-2.5 px-2 text-center font-bold text-zinc-400">
                                {row.pos}
                              </td>

                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2.5">
                                  {getTeamLogo(row.teamName, row.logoUrl) ? (
                                    <div className="w-5 h-5 relative shrink-0">
                                      <Image
                                        src={getTeamLogo(row.teamName, row.logoUrl)}
                                        alt={row.teamName}
                                        fill
                                        className="object-contain"
                                        unoptimized
                                      />
                                    </div>
                                  ) : (
                                    <div className="w-5 h-5 rounded-full bg-zinc-800 flex items-center justify-center text-[9px] font-bold text-zinc-400">
                                      {row.teamName.slice(0, 2).toUpperCase()}
                                    </div>
                                  )}
                                  <span className="font-bold text-white text-xs sm:text-sm truncate">
                                    {row.teamName}
                                  </span>
                                </div>
                              </td>

                              <td className="py-2.5 px-2 text-center font-mono font-black text-sm text-yellow-400 bg-yellow-950/20">
                                {row.pts}
                              </td>
                              <td className="py-2.5 px-2 text-center text-zinc-300">{row.pj}</td>
                              <td className="py-2.5 px-2 text-center text-zinc-300">{row.pg}</td>
                              <td className="py-2.5 px-2 text-center text-zinc-400">{row.pe}</td>
                              <td className="py-2.5 px-2 text-center text-zinc-500">{row.pp}</td>
                              <td className="py-2.5 px-2 text-center text-zinc-400">{row.gf}</td>
                              <td className="py-2.5 px-2 text-center text-zinc-400">{row.gc}</td>
                              <td
                                className={`py-2.5 px-2 text-center font-bold ${
                                  row.dif > 0 ? 'text-emerald-400' : row.dif < 0 ? 'text-red-400' : 'text-zinc-400'
                                }`}
                              >
                                {row.dif > 0 ? `+${row.dif}` : row.dif}
                              </td>

                              <td className="py-2.5 px-3 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  {(row.trend || []).map((trendVal: number, i: number) => (
                                    <span
                                      key={i}
                                      className={`w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center ${
                                        trendVal === 1
                                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/60'
                                          : trendVal === 2
                                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/60'
                                          : 'bg-red-500/20 text-red-400 border border-red-500/60'
                                      }`}
                                      title={trendVal === 1 ? 'Victoria' : trendVal === 2 ? 'Empate' : 'Derrota'}
                                    >
                                      {trendVal === 1 ? 'G' : trendVal === 2 ? 'E' : 'P'}
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* SUBTAB 2: TABLA ANUAL 2026 */}
            {afaSubTab === 'anual' && (
              <div className="bg-[#12131a] border border-zinc-800/90 rounded-3xl p-5 sm:p-7 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-500" />
                    <h2 className="text-lg font-black text-white uppercase tracking-wider">
                      Tabla Anual Acumulada 2026
                    </h2>
                  </div>
                  <span className="text-[10px] text-zinc-500 font-mono">
                    {promiedosData?.anual?.rows?.length || 30} Equipos
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead>
                      <tr className="border-b border-zinc-800/90 text-zinc-500 text-[10px] uppercase font-bold tracking-wider">
                        <th className="py-2.5 px-2 w-10 text-center">#</th>
                        <th className="py-2.5 px-3 min-w-[200px]">Equipo</th>
                        <th className="py-2.5 px-2 text-center w-12 text-white font-black bg-zinc-800/40">PTS</th>
                        <th className="py-2.5 px-2 text-center w-10">J</th>
                        <th className="py-2.5 px-2 text-center w-10">G</th>
                        <th className="py-2.5 px-2 text-center w-10">E</th>
                        <th className="py-2.5 px-2 text-center w-10">P</th>
                        <th className="py-2.5 px-2 text-center w-12">GF</th>
                        <th className="py-2.5 px-2 text-center w-12">GC</th>
                        <th className="py-2.5 px-2 text-center w-12 font-bold">+/-</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/40">
                      {(promiedosData?.anual?.rows || []).map((row: any, idx: number) => (
                        <tr
                          key={row.teamId || row.teamName}
                          className={`hover:bg-zinc-800/40 transition-colors ${
                            idx < 4
                              ? 'border-l-4 border-l-emerald-500'
                              : idx < 10
                              ? 'border-l-4 border-l-cyan-500'
                              : 'border-l-4 border-l-transparent'
                          }`}
                        >
                          <td className="py-2.5 px-2 text-center font-bold text-zinc-400">
                            {idx + 1}
                          </td>

                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              {getTeamLogo(row.teamName, row.logoUrl) ? (
                                <div className="w-5 h-5 relative shrink-0">
                                  <Image
                                    src={getTeamLogo(row.teamName, row.logoUrl)}
                                    alt={row.teamName}
                                    fill
                                    className="object-contain"
                                    unoptimized
                                  />
                                </div>
                              ) : (
                                <div className="w-5 h-5 rounded-full bg-zinc-800 flex items-center justify-center text-[9px] font-bold text-zinc-400">
                                  {row.teamName.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <span className="font-bold text-white text-xs sm:text-sm truncate">
                                {row.teamName}
                              </span>
                            </div>
                          </td>

                          <td className="py-2.5 px-2 text-center font-mono font-black text-sm text-yellow-400 bg-yellow-950/20">
                            {row.pts}
                          </td>
                          <td className="py-2.5 px-2 text-center text-zinc-300">{row.pj}</td>
                          <td className="py-2.5 px-2 text-center text-zinc-300">{row.pg}</td>
                          <td className="py-2.5 px-2 text-center text-zinc-400">{row.pe}</td>
                          <td className="py-2.5 px-2 text-center text-zinc-500">{row.pp}</td>
                          <td className="py-2.5 px-2 text-center text-zinc-400">{row.gf}</td>
                          <td className="py-2.5 px-2 text-center text-zinc-400">{row.gc}</td>
                          <td
                            className={`py-2.5 px-2 text-center font-bold ${
                              row.dif > 0 ? 'text-emerald-400' : row.dif < 0 ? 'text-red-400' : 'text-zinc-400'
                            }`}
                          >
                            {row.dif > 0 ? `+${row.dif}` : row.dif}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SUBTAB 3: TABLA DE PROMEDIOS */}
            {afaSubTab === 'promedios' && (
              <div className="bg-[#12131a] border border-zinc-800/90 rounded-3xl p-5 sm:p-7 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-red-500" />
                    <h2 className="text-lg font-black text-white uppercase tracking-wider">
                      Tabla de Promedios (Descenso)
                    </h2>
                  </div>
                  <span className="text-[10px] text-zinc-500 font-mono">
                    {promiedosData?.promedios?.rows?.length || 30} Equipos
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead>
                      <tr className="border-b border-zinc-800/90 text-zinc-500 text-[10px] uppercase font-bold tracking-wider">
                        <th className="py-2.5 px-2 w-10 text-center">#</th>
                        <th className="py-2.5 px-3 min-w-[200px]">Equipo</th>
                        <th className="py-2.5 px-2 text-center w-24 text-emerald-400 font-black bg-emerald-950/30">PROMEDIO</th>
                        <th className="py-2.5 px-2 text-center w-16 text-yellow-400 font-black">PTS</th>
                        <th className="py-2.5 px-2 text-center w-16">PJ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/40">
                      {(promiedosData?.promedios?.rows || []).map((row: any, idx: number) => (
                        <tr
                          key={row.teamId || row.teamName}
                          className={`hover:bg-zinc-800/40 transition-colors ${
                            idx >= (promiedosData?.promedios?.rows?.length || 30) - 2
                              ? 'border-l-4 border-l-red-500 bg-red-950/10'
                              : 'border-l-4 border-l-transparent'
                          }`}
                        >
                          <td className="py-2.5 px-2 text-center font-bold text-zinc-400">
                            {idx + 1}
                          </td>

                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              {getTeamLogo(row.teamName, row.logoUrl) ? (
                                <div className="w-5 h-5 relative shrink-0">
                                  <Image
                                    src={getTeamLogo(row.teamName, row.logoUrl)}
                                    alt={row.teamName}
                                    fill
                                    className="object-contain"
                                    unoptimized
                                  />
                                </div>
                              ) : (
                                <div className="w-5 h-5 rounded-full bg-zinc-800 flex items-center justify-center text-[9px] font-bold text-zinc-400">
                                  {row.teamName.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <span className="font-bold text-white text-xs sm:text-sm truncate">
                                {row.teamName}
                              </span>
                            </div>
                          </td>

                          <td className="py-2.5 px-2 text-center font-mono font-black text-sm text-emerald-400 bg-emerald-950/20">
                            {row.pct !== null && row.pct !== undefined ? Number(row.pct).toFixed(3) : '-'}
                          </td>

                          <td className="py-2.5 px-2 text-center font-mono font-bold text-yellow-400">
                            {row.pts}
                          </td>

                          <td className="py-2.5 px-2 text-center text-zinc-300">
                            {row.pj}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    )}
      </div>
    </main>
  );
}
