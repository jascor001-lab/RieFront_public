'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Envoltorio que reanima el contenido cada vez que cambia la ruta.
 * Da una sensación fluida y tecnológica al navegar entre Dashboard,
 * Citas, Pacientes, Historias Clínicas y Reportes.
 *
 * Además muestra una barra de progreso superior tipo "tech" durante
 * los primeros instantes de la transición.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const [loading, setLoading] = useState(false);
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    setLoading(true);
    const t = window.setTimeout(() => setLoading(false), 280);
    return () => window.clearTimeout(t);
  }, [pathname]);

  return (
    <div className="relative">
      {/* Barra de progreso superior tipo cargador */}
      <div
        aria-hidden
        className={`pointer-events-none fixed left-0 right-0 top-0 z-50 h-[3px] overflow-hidden transition-opacity duration-300 ${
          loading ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="relative h-full w-full bg-gradient-to-r from-transparent via-green-100/50 to-transparent">
          <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-emerald-400 via-green-500 to-emerald-300 shadow-[0_0_18px_rgba(34,197,94,0.85)] animate-shimmer-line" />
        </div>
      </div>

      {/* Capa de contenido reanimada por cada cambio de ruta */}
      <div key={pathname} className="animate-page-enter will-change-[transform,opacity,filter]">
        {children}
      </div>
    </div>
  );
}
