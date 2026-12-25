'use client';

import Link from 'next/link';
import { Lock, AlertTriangle, RefreshCw } from 'lucide-react';

interface AdminLoginScreenProps {
  password: string;
  setPassword: (value: string) => void;
  authError: string;
  authLoading: boolean;
  onSubmit: (e?: React.FormEvent) => void;
}

export default function AdminLoginScreen({
  password,
  setPassword,
  authError,
  authLoading,
  onSubmit,
}: AdminLoginScreenProps) {
  return (
    <main className="min-h-screen bg-[#0d0e12] text-white flex items-center justify-center p-4 font-mono">
      <div className="w-full max-w-md bg-[#12131a] border border-zinc-800 rounded-3xl p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-red-950/60 border border-red-800/60 flex items-center justify-center text-red-500">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black uppercase text-white tracking-wider">
              Panel de Control
            </h1>
            <div className="text-xs text-zinc-400">
              Pasión Lomonegra // Operaciones
            </div>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
              Clave de Acceso
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full bg-[#181922] border border-zinc-800 focus:border-red-500 rounded-xl px-4 py-3 text-sm text-white focus:outline-none transition"
            />
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/80 text-red-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-3.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black text-xs uppercase tracking-wider transition shadow-lg shadow-red-950/50 flex items-center justify-center gap-2"
          >
            {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Ingresar al Dashboard</span>}
          </button>

          <p className="text-[11px] text-zinc-500 text-center pt-2">
            Autenticación protegida con encriptación PBKDF2 SHA-512.
          </p>
        </form>

        <div className="pt-4 border-t border-zinc-800/80 text-center">
          <Link href="/" className="text-xs text-zinc-500 hover:text-white transition">
            &larr; Volver al sitio principal
          </Link>
        </div>
      </div>
    </main>
  );
}
