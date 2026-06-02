'use client';

import { useSidebarStore } from '@/store/useSidebarStore';

const stroke = {
  strokeWidth: 2.25,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

type Props = {
  /** Botón flotante en el borde del panel (sidebar). */
  variant?: 'edge' | 'inline';
  className?: string;
};

export function SidebarToggleButton({ variant = 'inline', className = '' }: Props) {
  const { open, toggle } = useSidebarStore();

  const label = open ? 'Ocultar menú lateral' : 'Mostrar menú lateral';

  if (variant === 'edge') {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={`fixed z-50 flex h-11 w-7 items-center justify-center rounded-r-xl border border-l-0 border-green-800/40 bg-gradient-to-b from-[#166534] to-[#14532D] text-white shadow-lg shadow-black/20 transition-[left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:from-[#15803d] hover:to-[#166534] focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 focus-visible:ring-offset-2 pointer-events-auto ${className}`}
        style={{ left: open ? 'calc(17.5rem - 0.875rem)' : 0, top: '5.5rem' }}
      >
        <svg
          className={`h-5 w-5 transition-transform duration-300 ${open ? '' : 'rotate-180'}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden
          {...stroke}
        >
          <path d="M15 19l-7-7 7-7" />
        </svg>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200/90 bg-white text-gray-600 shadow-sm transition-colors hover:border-green-200 hover:bg-green-50 hover:text-green-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500/40 ${className}`}
    >
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden {...stroke}>
        {open ? (
          <path d="M4 6h16M4 12h16M4 18h16" />
        ) : (
          <path d="M4 6h16M4 12h16M4 18h7" />
        )}
      </svg>
    </button>
  );
}
