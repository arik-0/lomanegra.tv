'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LogOut, User as UserIcon, Trophy, Youtube, Instagram, Camera, Menu, Smartphone } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import UserProfileModal from '@/components/UserProfileModal';
import { useSidebar } from '@/components/AppLayoutWrapper';

export default function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { toggleSidebar } = useSidebar();
  const supabase = createClient();

  useEffect(() => {
    async function getUser() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          setUser(user);
          setLoading(false);
          return;
        }
      } catch (err) {
        console.error('Error fetching user:', err);
      }

      // Si no hay usuario con sesión Supabase directa, verificar si pagó como invitado o hincha
      if (typeof document !== 'undefined') {
        const cookieMatch = document.cookie.match(/lomonegro_user_email=([^;]+)/);
        const cookieEmail = cookieMatch ? decodeURIComponent(cookieMatch[1].trim()) : null;
        let passEmail: string | null = null;
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('lomonegrotv_pass_')) {
              passEmail = localStorage.getItem(k);
              break;
            }
          }
        } catch {}
        const storedGuest =
          localStorage.getItem('lomonegrotv_guest_email') ||
          localStorage.getItem('lomanegratv_guest_email') ||
          passEmail;
        const buyerEmail = cookieEmail || storedGuest;
        if (buyerEmail && buyerEmail.includes('@')) {
          setUser({ id: 'guest-buyer', email: buyerEmail } as User);
          setLoading(false);
          return;
        }
      }

      setUser(null);
      setLoading(false);
    }
    getUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

  const handleSignOut = async () => {
    if (typeof window !== 'undefined') {
      try {
        Object.keys(localStorage).forEach((key) => {
          if (key.startsWith('lomonegrotv_') || key.startsWith('lomanegratv_')) {
            localStorage.removeItem(key);
          }
        });
      } catch {}
      document.cookie = 'lomonegro_user_email=; path=/; max-age=0';
      document.cookie = 'lomonegro_user_id=; path=/; max-age=0';
    }
    try {
      await fetch('/api/auth/authenticate', { method: 'DELETE' });
      await supabase.auth.signOut();
    } catch {}
    window.location.href = '/';
  };

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
      active
        ? 'bg-white/[0.11] text-white ring-1 ring-white/[0.16] shadow-sm'
        : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#09090e]/80 backdrop-blur-xl border-b border-white/[0.08] h-16 flex items-center shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Logotipo Oficial y Menú Hamburguesa */}
        <div className="flex items-center gap-2.5 lg:hidden">
          <button
            onClick={toggleSidebar}
            className="p-2 rounded-full text-zinc-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] ring-1 ring-white/[0.08] transition-all"
            aria-label="Abrir menú"
            title="Abrir menú de navegación"
          >
            <Menu className="w-4 h-4" />
          </button>

          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 sm:w-9 sm:h-9 relative flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Image
                src="/logo-pasion-lomonegra.png"
                alt="Pasión Lomonegra"
                fill
                className="object-contain"
                priority
              />
            </div>
            <div className="flex items-baseline font-black tracking-tight text-xs sm:text-sm">
              <span className="text-white">PASIÓN</span>
              <span className="text-red-500 ml-1">LOMONEGRA</span>
            </div>
          </Link>
        </div>

        {/* Enlaces de Cabecera en Desktop */}
        <div className="hidden lg:flex items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-500/10 ring-1 ring-red-500/30 text-red-400 text-[11px] font-bold tracking-wide uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <span>En Vivo</span>
          </div>

          <nav className="flex items-center gap-1 ml-1">
            <Link href="/posiciones" className={navLinkClass(pathname === '/posiciones')}>
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>Tablas &amp; Play-Offs</span>
            </Link>

            <Link href="/galeria" className={navLinkClass(pathname === '/galeria')}>
              <Camera className="w-3.5 h-3.5 text-red-400" />
              <span>Galería</span>
            </Link>

            <Link
              href="/app"
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
                pathname === '/app'
                  ? 'bg-red-500/20 text-white ring-1 ring-red-500/45'
                  : 'bg-red-500/10 hover:bg-red-500/20 text-red-300 hover:text-white ring-1 ring-red-500/25'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-red-400" />
              <span>App Móvil &amp; TV</span>
            </Link>
          </nav>

          <div className="flex items-center gap-1.5 pl-3 ml-1 border-l border-white/[0.08]">
            <a
              href="https://www.youtube.com/@PasionlomonegraByN"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-full bg-white/[0.04] hover:bg-red-500/15 ring-1 ring-white/[0.07] hover:ring-red-500/30 text-zinc-400 hover:text-red-400 transition-all"
              title="Canal Oficial de YouTube"
            >
              <Youtube className="w-4 h-4" />
            </a>
            <a
              href="https://www.instagram.com/pasion_lomonegra?igsi=ejZkcWJlejZ1NXU0"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-full bg-white/[0.04] hover:bg-pink-500/15 ring-1 ring-white/[0.07] hover:ring-pink-500/30 text-zinc-400 hover:text-pink-400 transition-all"
              title="Instagram Oficial"
            >
              <Instagram className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Acciones de Usuario */}
        <div className="flex items-center gap-2.5">
          {!loading && (
            <>
              {user ? (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsProfileOpen(true)}
                    className="flex items-center gap-2 text-xs text-zinc-200 hover:text-white bg-white/[0.06] hover:bg-white/[0.11] ring-1 ring-white/[0.1] px-3.5 py-1.5 rounded-full transition-all group cursor-pointer"
                    title="Ver puntos de visualización y pases adquiridos"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <UserIcon className="w-3.5 h-3.5 text-red-400 group-hover:scale-110 transition-transform shrink-0" />
                    <span className="truncate max-w-[110px] sm:max-w-[150px] font-semibold">{user.email}</span>
                    <span className="hidden sm:inline-flex items-center text-[10px] font-mono text-amber-300 bg-amber-500/15 ring-1 ring-amber-500/30 px-2 py-0.5 rounded-full font-bold shrink-0">
                      ★ 1.450 pts
                    </span>
                  </button>

                  <button
                    onClick={handleSignOut}
                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white ring-1 ring-white/[0.09] transition-all"
                    title="Cerrar sesión"
                  >
                    <LogOut className="w-3.5 h-3.5 text-red-400" />
                    <span className="hidden sm:inline">Salir</span>
                  </button>

                  <UserProfileModal
                    isOpen={isProfileOpen}
                    onClose={() => setIsProfileOpen(false)}
                    userEmail={user.email || 'socio@pasionlomonegra.com'}
                    onSignOut={handleSignOut}
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href="/login"
                    className="text-xs font-bold tracking-wide px-4 py-2 rounded-full bg-white hover:bg-zinc-200 text-black shadow-[0_4px_20px_rgba(255,255,255,0.18)] transition-all active:scale-95"
                  >
                    Iniciar Sesión
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
