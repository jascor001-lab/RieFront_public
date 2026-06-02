// components/layout/sidebar/Sidebar.tsx
'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { SidebarToggleButton } from '@/components/layout/sidebar/SidebarToggleButton';
import { MARCA, NAV } from '@/lib/terminologiaMoliRie';
import { useSidebarStore } from '@/store/useSidebarStore';

type IconProps = { className?: string };

const stroke = {
  strokeWidth: 2.25,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function IconHome({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" {...stroke}>
      <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  );
}

function IconCalendar({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" {...stroke}>
      <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function IconUsers({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" {...stroke}>
      <path d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  );
}

function IconClipboard({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" {...stroke}>
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
    </svg>
  );
}

function IconChart({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" {...stroke}>
      <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );
}

function IconTherapy({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" {...stroke}>
      <path d="M4.5 12.5l3-3m0 0l3 3m-3-3v8.5M12 5.5l3 3m0 0l3-3m-3 3V3.5M7.5 19.5h9a2 2 0 002-2v-1.5a4.5 4.5 0 00-9 0V17.5a2 2 0 002 2z" />
    </svg>
  );
}

function IconDocument({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" {...stroke}>
      <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}

function IconMedkit({ className }: IconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" {...stroke}>
      <path d="M9 7V5a3 3 0 013-3h0a3 3 0 013 3v2m-9 0h12a2 2 0 012 2v9a3 3 0 01-3 3H7a3 3 0 01-3-3V9a2 2 0 012-2zm6 3v6m3-3H9" />
    </svg>
  );
}

const navItems = [
  { label: NAV.dashboard, href: '/dashboard', Icon: IconHome },
  { label: NAV.citas, href: '/dashboard/citas', Icon: IconCalendar },
  { label: NAV.pacientes, href: '/dashboard/pacientes', Icon: IconUsers },
  { label: NAV.profesionales, href: '/dashboard/medicos', Icon: IconMedkit },
  { label: NAV.expedientes, href: '/dashboard/historias-clinicas', Icon: IconClipboard },
  {
    label: NAV.evolucionesTerapeuticas,
    href: '/dashboard/evoluciones-terapeuticas',
    Icon: IconClipboard,
  },
  {
    label: NAV.informesConsentimientos,
    href: '/dashboard/informes-consentimientos',
    Icon: IconDocument,
  },
  { label: NAV.reportes, href: '/dashboard/reportes', Icon: IconChart },
  {
    label: NAV.terapiasEspecialidades,
    href: '/dashboard/terapias-especialidades',
    Icon: IconTherapy,
  },
];

function NavIconWrap({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-all duration-300 ease-out will-change-transform ${
        active
          ? 'bg-gradient-to-br from-green-300/40 to-emerald-400/25 text-white shadow-lg shadow-black/25 ring-2 ring-green-200/55 animate-nav-pop'
          : 'bg-white/12 text-green-50 ring-1 ring-white/20 group-hover:bg-white/22 group-hover:text-white group-hover:ring-white/30 group-hover:scale-[1.06]'
      }`}
    >
      {children}
    </span>
  );
}

export const Sidebar = () => {
  const open = useSidebarStore((s) => s.open);
  const setOpen = useSidebarStore((s) => s.setOpen);
  const pathnameRaw = usePathname();
  const pathname = typeof pathnameRaw === 'string' ? pathnameRaw : '';
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const handleNavClick = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      setOpen(false);
    }
  };

  const initials = user ? `${user.name.charAt(0)}${user.lastname.charAt(0)}`.toUpperCase() : 'U';
  const fullName = user ? `${user.name} ${user.lastname}` : 'Usuario';

  return (
    <aside
      aria-hidden={!open}
      className={`flex h-screen shrink-0 flex-col overflow-hidden bg-gradient-to-b from-[#134e2a] to-[#14532D] text-white shadow-xl shadow-black/20 ring-1 ring-black/10 transition-[width,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:w-[17.5rem] ${
        open
          ? 'w-[17.5rem] min-w-[17.5rem] max-lg:translate-x-0 pointer-events-auto'
          : 'w-0 min-w-0 max-lg:-translate-x-full pointer-events-none'
      }`}
    >
      <div className="flex h-full w-[17.5rem] shrink-0 flex-col">
      {/* Logo */}
      <div className="border-b border-green-800/45 px-6 py-6">
        <div className="flex items-start justify-between gap-2">
        <Link href="/dashboard" className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-green-400/90 to-emerald-600 text-lg font-extrabold text-white shadow-lg shadow-black/25 ring-2 ring-white/25">
            M
          </div>
          <div className="min-w-0">
            <span className="block text-2xl font-extrabold tracking-tight">{MARCA.nombre}</span>
            <span className="block truncate text-[10px] font-medium uppercase tracking-wide text-green-200/80">
              Neurodesarrollo
            </span>
          </div>
        </Link>
        <SidebarToggleButton variant="inline" className="!h-9 !w-9 shrink-0 border-green-700/50 bg-white/10 text-green-50 hover:bg-white/20 hover:text-white lg:hidden" />
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          const Icon = item.Icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              onClick={handleNavClick}
              className={`group relative flex items-center gap-3.5 overflow-hidden rounded-2xl px-3.5 py-3.5 text-base font-semibold transition-all duration-300 ease-out will-change-transform ${
                isActive
                  ? 'bg-white/16 text-white shadow-lg shadow-black/15 ring-1 ring-white/15 translate-x-0.5'
                  : 'text-green-50/90 hover:translate-x-1 hover:bg-white/12 hover:text-white'
              }`}
            >
              {/* Indicador lateral animado para el item activo */}
              <span
                aria-hidden
                className={`absolute left-0 top-1/2 h-8 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-emerald-300 to-green-400 shadow-[0_0_10px_rgba(134,239,172,0.65)] transition-all duration-300 ${
                  isActive ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'
                }`}
              />
              <NavIconWrap active={isActive}>
                <Icon className="h-6 w-6" />
              </NavIconWrap>
              <span className="min-w-0 flex-1 leading-snug">{item.label}</span>
              {isActive && (
                <span className="h-2 w-2 shrink-0 rounded-full bg-green-300 shadow-[0_0_10px_rgba(134,239,172,0.9)] animate-nav-pop" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-green-800/45 px-4 py-5">
        <div className="flex items-center gap-3 rounded-2xl px-2 py-2">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-green-500 to-green-700 text-sm font-extrabold shadow-md ring-2 ring-white/15">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">{fullName}</p>
            <p className="text-sm text-green-200/75">Usuario</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="ml-auto rounded-xl p-2.5 text-green-200/80 transition-colors hover:bg-green-800/60 hover:text-white"
            title="Cerrar Sesión"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" {...stroke}>
              <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>
      </div>
    </aside>
  );
};
