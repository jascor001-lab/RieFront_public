// components/layout/sidebar/Sidebar.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navItems = [
  { label: 'Dashboard', href: '/dashboard', icon: '📊' },
  { label: 'Citas', href: '/dashboard/citas', icon: '📅' },
  { label: 'Pacientes', href: '/dashboard/pacientes', icon: '👥' },
  { label: 'Historias Clínicas', href: '/dashboard/historias-clinicas', icon: '📋' },
  { label: 'Reportes', href: '/dashboard/reportes', icon: '📈' },
];

export const Sidebar = () => {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-[#14532D] text-white h-screen flex flex-col shrink-0">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-green-800/40">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center text-lg font-bold backdrop-blur-sm">
            M
          </div>
          <span className="text-xl font-bold tracking-tight">MoliRie</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href || 
            (item.href !== '/dashboard' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`
                flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium
                transition-all duration-200
                ${isActive
                  ? 'bg-white/15 text-white shadow-lg shadow-black/10'
                  : 'text-green-100/80 hover:bg-white/10 hover:text-white'
                }
              `}
            >
              <span className="text-lg">{item.icon}</span>
              <span>{item.label}</span>
              {isActive && (
                <div className="ml-auto w-1.5 h-1.5 bg-green-300 rounded-full animate-pulse" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-green-800/40">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center text-xs font-bold">
            MF
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">María Fernanda</p>
            <p className="text-xs text-green-300/60">Terapeuta</p>
          </div>
        </div>
      </div>
    </aside>
  );
};