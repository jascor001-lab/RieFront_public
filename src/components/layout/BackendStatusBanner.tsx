'use client';

import { useBackendStatus } from '@/hooks/useBackendStatus';

export function BackendStatusBanner() {
  const { conectado, mensaje, comprobando, comprobar } = useBackendStatus();

  if (conectado !== false) return null;

  return (
    <div
      className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
      role="status"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
        <p>
          <span className="font-semibold">Modo sin servidor.</span>{' '}
          {mensaje} Puede cambiar de sección con normalidad; al reconectar use «Reintentar».
        </p>
        <button
          type="button"
          onClick={() => void comprobar()}
          disabled={comprobando}
          className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
        >
          {comprobando ? 'Comprobando…' : 'Reintentar conexión'}
        </button>
      </div>
    </div>
  );
}
