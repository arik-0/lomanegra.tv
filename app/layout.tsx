import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Barlow_Condensed, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import AppLayoutWrapper from '@/components/AppLayoutWrapper';

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://pasionlomonegra.com';

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: 'Pasión Lomonegra - Transmisiones Oficiales en Vivo',
    template: '%s | Pasión Lomonegra',
  },
  description:
    'Plataforma oficial de transmisiones en vivo y pay-per-view de Pasión Lomonegra. Viví los partidos de la Liga Deportiva del Sur en directo en alta definición con Cloudflare Stream.',
  keywords: [
    'Pasión Lomonegra',
    'Blanco y Negro',
    'Liga Deportiva del Sur',
    'Fútbol en vivo',
    'Hockey en vivo',
    'Streaming LDDS',
    'Alcorta',
  ],
  authors: [{ name: 'Pasión Lomonegra' }],
  creator: 'Pasión Lomonegra',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-144.png', sizes: '144x144', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/logo-pasion-lomonegra.png', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  openGraph: {
    title: 'Pasión Lomonegra - Transmisiones Oficiales en Vivo',
    description:
      'Plataforma oficial de transmisiones en vivo y PPV de Pasión Lomonegra. Viví la Liga Deportiva del Sur en directo.',
    url: baseUrl,
    siteName: 'Pasión Lomonegra',
    locale: 'es_AR',
    type: 'website',
    images: [
      {
        url: '/logo-pasion-lomonegra.png',
        width: 800,
        height: 800,
        alt: 'Pasión Lomonegra',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pasión Lomonegra - Transmisiones Oficiales en Vivo',
    description:
      'Plataforma oficial de transmisiones en vivo y PPV de Pasión Lomonegra.',
    images: ['/logo-pasion-lomonegra.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`dark ${barlowCondensed.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-[#07070b] text-zinc-100 min-h-screen flex flex-col antialiased selection:bg-red-500/90 selection:text-white">
        <AppLayoutWrapper>
          <Navbar />
          <div className="flex-1">{children}</div>

          {/* Footer Editorial y Legal Oficial */}
          <footer className="border-t border-white/[0.08] bg-[#050508]/95 py-10 text-xs mb-16 lg:mb-0">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 items-center gap-6 text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-3">
                  <div className="w-8 h-8 relative shrink-0">
                    <Image
                      src="/logo-pasion-lomonegra.png"
                      alt="Pasión Lomonegra"
                      fill
                      className="object-contain"
                    />
                  </div>
                  <div className="leading-tight">
                    <span className="font-semibold text-white block">
                      Pasión Lomonegra
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      Transmisión Oficial en Vivo
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 text-zinc-400">
                  <Link
                    href="/app"
                    className="px-3 py-1.5 rounded-full bg-red-500/10 ring-1 ring-red-500/25 text-red-400 hover:bg-red-500/20 hover:text-red-300 font-semibold transition-all"
                  >
                    App Móvil &amp; TV
                  </Link>
                  <Link
                    href="/vincular"
                    className="px-3 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-white transition-all"
                  >
                    Vincular TV
                  </Link>
                  <Link
                    href="/posiciones"
                    className="px-3 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-white transition-all"
                  >
                    Tablas
                  </Link>
                  <a
                    href="https://www.youtube.com/@PasionlomonegraByN"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-red-400 transition-all"
                  >
                    YouTube
                  </a>
                  <a
                    href="https://www.instagram.com/pasion_lomonegra?igsi=ejZkcWJlejZ1NXU0"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-full hover:bg-white/[0.06] hover:text-pink-400 transition-all"
                  >
                    Instagram
                  </a>
                </div>

                <div className="flex items-center justify-center md:justify-end text-zinc-500">
                  <span className="text-zinc-400 font-medium">
                    © {new Date().getFullYear()} Pasión Lomonegra
                  </span>
                </div>
              </div>

              <div className="pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-zinc-500">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    href="/terminos"
                    className="px-2.5 py-1 rounded-full hover:bg-white/[0.05] hover:text-zinc-300 transition-colors"
                  >
                    Términos y Condiciones
                  </Link>
                  <Link
                    href="/privacidad"
                    className="px-2.5 py-1 rounded-full hover:bg-white/[0.05] hover:text-zinc-300 transition-colors"
                  >
                    Política de Privacidad (Ley 25.326)
                  </Link>
                  <Link
                    href="/arrepentimiento"
                    className="px-3 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] ring-1 ring-white/[0.09] text-zinc-300 hover:text-white font-medium transition-all"
                  >
                    Botón de Arrepentimiento (Ley 24.240)
                  </Link>
                </div>
                <div className="text-[11px] text-zinc-600 text-center sm:text-right">
                  Protegido por Ley 11.723 · Pagos procesados con estándar PCI-DSS
                </div>
              </div>
            </div>
          </footer>
        </AppLayoutWrapper>
      </body>
    </html>
  );
}
