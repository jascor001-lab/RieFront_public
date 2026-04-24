// components/layout/topbar/TopBar.tsx
'use client';

import { usePathname } from 'next/navigation';

const titleMap: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/citas': 'Citas',
  '/dashboard/pacientes': 'Pacientes',
  '/dashboard/historias-clinicas': 'Historias Clínicas',
  '/dashboard/reportes': 'Reportes',
};

export const TopBar = () => {
  const pathname = usePathname();
  
  // Find the matching title
  const title = Object.entries(titleMap).reduce((acc, [path, t]) => {
    if (pathname.startsWith(path)) return t;
    return acc;
  }, 'Dashboard');

  return (
    <div className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-6 shrink-0">
      <div className="flex items-center gap-3">
        <h2 className="font-semibold text-gray-800 text-lg">{title}</h2>
      </div>

      <div className="flex items-center gap-4">
        {/* Search */}
        <div className="hidden md:flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2 text-sm text-gray-400 w-56">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <span>Buscar...</span>
        </div>

        {/* Notifications */}
        <button className="relative p-2 text-gray-400 hover:text-gray-600 transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">3</span>
        </button>

        {/* User info */}
        <div className="flex items-center gap-3 pl-3 border-l border-gray-100">
          <span className="text-sm text-gray-600 font-medium">María Fernanda</span>
          <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-md">
            MF
          </div>
        </div>
      </div>
    </div>
  );
};