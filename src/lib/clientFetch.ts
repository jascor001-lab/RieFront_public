/**
 * fetch hacia rutas `/api/*` del front, reenviando token JWT si existe.
 */

export async function fetchApi(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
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
  return fetch(path, {
    ...init,
    headers,
    cache: init.cache ?? 'no-store',
  });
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
  if (res.status === 502) {
    return 'No hay conexión con el servidor. Verifique que el backend Nest esté en marcha y BACKEND_ORIGIN en .env.local.';
  }
  return fallback;
}
