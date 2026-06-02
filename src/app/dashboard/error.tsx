'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { logger } from '@/lib/logger';
import { safeClientErrorMessage } from '@/lib/security';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error('Error en dashboard', error.digest ?? 'sin-ref');
  }, [error]);

  return (
    <div className="rounded-2xl border border-red-200 bg-red-50/50 p-8 text-center">
      <h2 className="text-lg font-semibold text-gray-800 mb-2">Error en el panel</h2>
      <p className="text-sm text-gray-600 mb-4">
        {safeClientErrorMessage(error)}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700"
        >
          Reintentar
        </button>
        <Link
          href="/dashboard"
          className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50"
        >
          Ir al inicio
        </Link>
      </div>
    </div>
  );
}
