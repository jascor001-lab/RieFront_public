// components/layout/topbar/TopBar.tsx
'use client';

import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { SidebarToggleButton } from '@/components/layout/sidebar/SidebarToggleButton';
import { NAV } from '@/lib/terminologiaMoliRie';

const titleMap: Record<string, string> = {
  '/dashboard': NAV.dashboard,
  '/dashboard/citas': NAV.citas,
  '/dashboard/pacientes': NAV.pacientes,
  '/dashboard/medicos': NAV.profesionales,
  '/dashboard/historias-clinicas': NAV.expedientes,
  '/dashboard/evoluciones-terapeuticas': NAV.evolucionesTerapeuticas,
  '/dashboard/informes-consentimientos': 'Informes',
  '/dashboard/reportes': NAV.reportes,
  '/dashboard/terapias-especialidades': NAV.terapiasEspecialidades,
};

const stroke = {
  strokeWidth: 2.25,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const TopBar = () => {
  const pathnameRaw = usePathname();
  const pathname = typeof pathnameRaw === 'string' ? pathnameRaw : '';
  const user = useAuthStore((state) => state.user);

  const initials = user ? `${user.name.charAt(0)}${user.lastname.charAt(0)}`.toUpperCase() : 'U';
  const fullName = user ? `${user.name} ${user.lastname}` : 'Usuario';

  const title =
    Object.entries(titleMap)
      .sort((a, b) => b[0].length - a[0].length)
      .find(([path]) => pathname.startsWith(path))?.[1] ?? 'Dashboard';

  return (
    <div className="flex h-[4.25rem] shrink-0 items-center justify-between border-b border-gray-100/90 bg-white/95 px-6 shadow-sm backdrop-blur-sm md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarToggleButton variant="inline" />
        <h2 className="truncate text-xl font-extrabold tracking-tight text-gray-900 md:text-2xl">{title}</h2>
      </div>

      <div className="flex items-center gap-3 md:gap-5">
        <div className="hidden items-center gap-2.5 rounded-2xl border border-gray-200/80 bg-gray-50/90 px-4 py-2.5 text-base text-gray-500 shadow-inner md:flex md:min-w-[14rem] lg:min-w-[18rem]">
          <svg className="h-5 w-5 shrink-0 text-green-700/70" fill="none" stroke="currentColor" viewBox="0 0 24 24" {...stroke}>
            <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <span className="font-medium">Buscar...</span>
        </div>

        <button
          type="button"
          className="relative rounded-xl p-2.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-green-800"
          aria-label="Notificaciones"
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" {...stroke}>
            <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[11px] font-bold text-white shadow-md ring-2 ring-white">
            3
          </span>
        </button>

        <div className="flex items-center gap-3 border-l border-gray-200 pl-3 md:pl-5">
          <span className="hidden max-w-[10rem] truncate text-base font-semibold text-gray-700 sm:inline md:max-w-[14rem]">
            {fullName}
          </span>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-green-400 to-green-700 text-sm font-extrabold text-white shadow-lg ring-2 ring-green-900/10">
            {initials}
          </div>
        </div>
      </div>
    </div>
  );
};
