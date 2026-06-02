'use client';

import { useEffect } from 'react';
import { logger } from '@/lib/logger';
import { safeClientErrorMessage } from '@/lib/security';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error('Error de aplicación', error.digest ?? 'sin-ref');
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="max-w-md w-full rounded-2xl border border-red-200 bg-white p-6 shadow-sm text-center">
        <h2 className="text-lg font-semibold text-gray-800 mb-2">Algo salió mal</h2>
        <p className="text-sm text-gray-600 mb-4">
          {safeClientErrorMessage(error)}
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}
