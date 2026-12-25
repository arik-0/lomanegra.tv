'use client';

import { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

interface MatchStatusProps {
  targetDate: string | null;
  isDateConfirmed: boolean;
}

function useMatchTimer(targetDate: string | null, isDateConfirmed: boolean) {
  const [mounted, setMounted] = useState(false);
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    diffMs: number;
    isPast: boolean;
  }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    diffMs: 0,
    isPast: false,
  });

  useEffect(() => {
    setMounted(true);

    if (!isDateConfirmed || !targetDate) {
      return;
    }

    function calculate() {
      const matchTime = new Date(targetDate!).getTime();
      const now = Date.now();
      const diffMs = matchTime - now;

      if (isNaN(matchTime) || diffMs <= 0) {
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          diffMs: 0,
          isPast: true,
        });
        return;
      }

      setTimeLeft({
        days: Math.floor(diffMs / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diffMs / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diffMs / 1000 / 60) % 60),
        seconds: Math.floor((diffMs / 1000) % 60),
        diffMs,
        isPast: false,
      });
    }

    calculate();
    const interval = setInterval(calculate, 1000);
    return () => clearInterval(interval);
  }, [targetDate, isDateConfirmed]);

  const isConfirmed = isDateConfirmed && !!targetDate;
  const isLive = isConfirmed && timeLeft.isPast && mounted;

  let badgeText = 'Próxima transmisión en vivo';
  if (!isConfirmed) {
    badgeText = 'Evento a confirmar · Señal en espera';
  } else if (isLive) {
    badgeText = 'En directo';
  } else {
    const hours = timeLeft.diffMs / (1000 * 60 * 60);
    if (hours <= 1) {
      badgeText = 'Comienza en breve · Transmisión en vivo';
    } else {
      badgeText = 'Próxima transmisión en vivo';
    }
  }

  return { mounted, timeLeft, isConfirmed, isLive, badgeText };
}

// 1. Badge Superior Dinámico
export function MatchHeroBadge({ targetDate, isDateConfirmed }: MatchStatusProps) {
  const { isLive, isConfirmed, badgeText } = useMatchTimer(targetDate, isDateConfirmed);

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div
        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-sans font-semibold tracking-wide transition-all duration-300 ${
          isLive
            ? 'bg-red-600 text-white shadow-[0_0_20px_rgba(220,38,38,0.5)] animate-pulse'
            : !isConfirmed
            ? 'bg-amber-500/10 ring-1 ring-amber-500/30 text-amber-300'
            : 'bg-red-500/15 ring-1 ring-red-500/35 text-red-300'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            isLive
              ? 'bg-white animate-ping'
              : !isConfirmed
              ? 'bg-amber-400'
              : 'bg-red-400 animate-ping'
          }`}
        />
        <span>{badgeText}</span>
      </div>
    </div>
  );
}

// 2. Contador Dinámico que se sincroniza solo al partido
export function MatchHeroCountdown({ targetDate, isDateConfirmed }: MatchStatusProps) {
  const { timeLeft, isConfirmed, isLive } = useMatchTimer(targetDate, isDateConfirmed);

  if (!isConfirmed) {
    return (
      <div className="pt-1">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 ring-1 ring-amber-500/25 text-amber-300 text-xs font-sans font-medium">
          <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Fecha y horario a confirmar por la liga</span>
        </div>
      </div>
    );
  }

  if (isLive) {
    return (
      <div className="pt-1">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/15 ring-1 ring-red-500/35 text-red-300 text-xs font-sans font-semibold">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
          <span>Señal en transmisión directa en el reproductor</span>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-1">
      <span className="text-[11px] font-sans font-medium text-zinc-400 block mb-2">
        Comienza en
      </span>
      <div className="flex items-center gap-2 sm:gap-2.5 text-center font-mono">
        {timeLeft.days > 0 && (
          <div className="bg-white/[0.04] ring-1 ring-white/[0.09] rounded-2xl px-3.5 py-2.5 min-w-[58px] backdrop-blur-sm">
            <span className="block text-xl sm:text-2xl font-black tabular-nums text-white leading-none">
              {String(timeLeft.days).padStart(2, '0')}
            </span>
            <span className="text-[9px] font-sans font-semibold uppercase tracking-widest text-zinc-400 mt-1 block">
              Días
            </span>
          </div>
        )}
        <div className="bg-white/[0.04] ring-1 ring-white/[0.09] rounded-2xl px-3.5 py-2.5 min-w-[58px] backdrop-blur-sm">
          <span className="block text-xl sm:text-2xl font-black tabular-nums text-white leading-none">
            {String(timeLeft.hours).padStart(2, '0')}
          </span>
          <span className="text-[9px] font-sans font-semibold uppercase tracking-widest text-zinc-400 mt-1 block">
            Hs
          </span>
        </div>
        <span className="text-zinc-600 font-bold text-lg -mt-3">:</span>
        <div className="bg-white/[0.04] ring-1 ring-white/[0.09] rounded-2xl px-3.5 py-2.5 min-w-[58px] backdrop-blur-sm">
          <span className="block text-xl sm:text-2xl font-black tabular-nums text-white leading-none">
            {String(timeLeft.minutes).padStart(2, '0')}
          </span>
          <span className="text-[9px] font-sans font-semibold uppercase tracking-widest text-zinc-400 mt-1 block">
            Min
          </span>
        </div>
        <span className="text-zinc-600 font-bold text-lg -mt-3">:</span>
        <div className="bg-white/[0.04] ring-1 ring-white/[0.09] rounded-2xl px-3.5 py-2.5 min-w-[58px] backdrop-blur-sm">
          <span className="block text-xl sm:text-2xl font-black tabular-nums text-red-400 animate-pulse leading-none">
            {String(timeLeft.seconds).padStart(2, '0')}
          </span>
          <span className="text-[9px] font-sans font-semibold uppercase tracking-widest text-zinc-400 mt-1 block">
            Seg
          </span>
        </div>
      </div>
    </div>
  );
}
