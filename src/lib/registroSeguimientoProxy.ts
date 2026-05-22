import 'server-only';
import { getBackendTriajeBase } from '@/lib/backendOrigin';

/** Proxy al endpoint legacy del backend (`/triaje`). */
export function getRegistroSeguimientoProxyBases(): string[] {
  const base = getBackendTriajeBase().replace(/\/+$/g, '');
  return [base];
}
