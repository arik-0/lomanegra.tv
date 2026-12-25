'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Radio, Calendar, Trophy, Menu } from 'lucide-react';

interface BottomNavProps {
  onOpenSidebar: () => void;
}

export default function BottomNav({ onOpenSidebar }: BottomNavProps) {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const isPosiciones = pathname === '/posiciones';

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#09090e]/90 backdrop-blur-xl border-t border-white/[0.08] pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-12px_32px_rgba(0,0,0,0.65)]">
      <div className="grid grid-cols-4 h-16">
        {/* 1. Transmisión En Vivo */}
        <Link
          href="/"
          className={`relative flex flex-col items-center justify-center gap-1 text-center transition-colors ${
            isHome ? 'text-white font-semibold' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {isHome && (
            <span className="absolute top-0 w-6 h-0.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
          )}
          <div className="relative">
            <Radio className={`w-4.5 h-4.5 w-[18px] h-[18px] ${isHome ? 'text-red-500' : ''}`} />
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
          </div>
          <span className="text-[10px] font-sans font-semibold tracking-wide">
            En Vivo
          </span>
        </Link>

        {/* 2. Tablas de Posiciones y Play-offs */}
        <Link
          href="/posiciones"
          className={`relative flex flex-col items-center justify-center gap-1 text-center transition-colors ${
            isPosiciones ? 'text-white font-semibold' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {isPosiciones && (
            <span className="absolute top-0 w-6 h-0.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
          )}
          <Trophy className={`w-[18px] h-[18px] ${isPosiciones ? 'text-amber-400' : 'text-amber-500/80'}`} />
          <span className="text-[10px] font-sans font-semibold tracking-wide">
            Tablas
          </span>
        </Link>

        {/* 3. Agenda */}
        <button
          onClick={onOpenSidebar}
          className="relative flex flex-col items-center justify-center gap-1 text-center text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <Calendar className="w-[18px] h-[18px]" />
          <span className="text-[10px] font-sans font-semibold tracking-wide">
            Agenda
          </span>
        </button>

        {/* 4. Menú Completo (Abre Sidebar Full Width) */}
        <button
          onClick={onOpenSidebar}
          className="relative flex flex-col items-center justify-center gap-1 text-center text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <Menu className="w-[18px] h-[18px]" />
          <span className="text-[10px] font-sans font-semibold tracking-wide">
            Menú
          </span>
        </button>
      </div>
    </nav>
  );
}
