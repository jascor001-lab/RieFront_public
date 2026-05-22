import 'server-only';

import { getBackendIcdSearchUrl } from '@/lib/backendOrigin';

const BACKEND_TIMEOUT_MS = 6_000;

/** Proxy al microservicio OMS interno (`/api/v1/icd/search`). */
export async function buscarIcdBackend(
  query: string,
  page = 1
): Promise<Record<string, unknown>> {
  const base = getBackendIcdSearchUrl();
  const target = `${base}?q=${encodeURIComponent(query)}&page=${encodeURIComponent(String(page))}`;

  const res = await fetch(target, {
    method: 'GET',
    cache: 'no-store',
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
  });

  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json')
    ? await res.json()
    : { message: await res.text() };

  if (!res.ok) {
    const msg =
      body && typeof body === 'object' && 'message' in body
        ? String((body as { message: unknown }).message)
        : `Servicio CIE respondió ${res.status}`;
    throw new Error(msg);
  }

  if (!body || typeof body !== 'object') {
    throw new Error('Respuesta CIE inválida');
  }

  return body as Record<string, unknown>;
}
