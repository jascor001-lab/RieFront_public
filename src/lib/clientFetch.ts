/**
 * fetch hacia rutas `/api/*` del front, reenviando token JWT si existe.
 */

import { useBackendReachabilityStore } from '@/store/useBackendReachabilityStore';

/** Tiempo máximo de espera por petición en el navegador (backend apagado). */
export const CLIENT_FETCH_TIMEOUT_MS = 5_000;

const MENSAJE_OFFLINE =
  'Sin conexión con el servidor. Puede seguir navegando; los datos mostrados pueden ser de la última sesión.';

function respuestaOfflineRapida(): Response {
  return new Response(
    JSON.stringify({ message: MENSAJE_OFFLINE, offline: true }),
    {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

export type FetchApiOptions = {
  /** Para comprobar conexión aunque el sistema esté en cooldown offline. */
  bypassOffline?: boolean;
};

export async function fetchApi(
  path: string,
  init: RequestInit = {},
  options?: FetchApiOptions
): Promise<Response> {
  const reach = useBackendReachabilityStore.getState();
  if (!options?.bypassOffline && reach.debeOmitirFetch()) {
    return respuestaOfflineRapida();
  }

  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token')?.trim();
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_FETCH_TIMEOUT_MS);
  const extSignal = init.signal;
  if (extSignal) {
    if (extSignal.aborted) controller.abort();
    else extSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const res = await fetch(path, {
      ...init,
      headers,
      cache: init.cache ?? 'no-store',
      signal: controller.signal,
    });

    if (res.ok) {
      reach.marcarOnline();
    } else if (res.status === 502 || res.status === 503) {
      const msg = await mensajeErrorApi(res.clone(), MENSAJE_OFFLINE);
      reach.marcarOffline(msg);
    }

    return res;
  } catch {
    reach.marcarOffline(MENSAJE_OFFLINE);
    return respuestaOfflineRapida();
  } finally {
    clearTimeout(timer);
  }
}

export async function mensajeErrorApi(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (body && typeof body === 'object' && 'message' in body) {
      const msg = (body as { message?: unknown }).message;
      if (typeof msg === 'string' && msg.trim()) return msg.trim();
      if (Array.isArray(msg) && msg.length > 0) {
        return msg.map(String).join(' ');
      }
    }
  } catch {
    /* cuerpo no JSON */
  }
  if (res.status === 502 || res.status === 503) {
    return MENSAJE_OFFLINE;
  }
  return fallback;
}
