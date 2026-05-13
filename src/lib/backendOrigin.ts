/**
 * URL base del backend (sin barra final).
 * Configura en `.env.local`: NEXT_PUBLIC_BACKEND_ORIGIN=http://192.168.7.206:3013
 */
export function getBackendOrigin(): string {
  const fromEnv =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BACKEND_ORIGIN?.trim()
      : undefined;
  const fallback = 'http://192.168.7.206:3013';
  return (fromEnv || fallback).replace(/\/+$/g, '');
}

/**
 * Prefijo de la API de evolución/seguimiento (sin slashes).
 * Si en Postman el GET/POST es otro path (ej. `seguimiento-clinico`), define:
 * NEXT_PUBLIC_BACKEND_EVOLUCION_PATH=seguimiento-clinico
 */
export function getBackendEvolucionBase(): string {
  const raw =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BACKEND_EVOLUCION_PATH?.trim()
      : undefined;
  const segment = (raw || 'evolucion-clinica').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/**
 * Prefijo de la API de triaje (sin slashes).
 * Si en backend el path es distinto, define:
 * NEXT_PUBLIC_BACKEND_TRIAJE_PATH=tu-path
 */
export function getBackendTriajeBase(): string {
  const raw =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BACKEND_TRIAJE_PATH?.trim()
      : undefined;
  const segment = (raw || 'triaje').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}
