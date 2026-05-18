import 'server-only';

/**
 * URL base del backend (sin barra final). Solo servidor — no va al bundle del navegador.
 * Define en `.env.local`: BACKEND_ORIGIN (ver `.env.example`).
 */
export function getBackendOrigin(): string {
  const fromEnv = process.env.BACKEND_ORIGIN?.trim();
  const devFallback =
    process.env.NODE_ENV === 'development' ? 'http://localhost:3006' : '';
  return (fromEnv || devFallback).replace(/\/+$/g, '');
}

/**
 * Prefijo de la API de evolución/seguimiento (sin slashes).
 * Opcional: BACKEND_EVOLUCION_PATH en `.env.local`
 */
export function getBackendEvolucionBase(): string {
  const raw = process.env.BACKEND_EVOLUCION_PATH?.trim();
  const segment = (raw || 'evolucion-clinica').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** Prefijo de la API de triaje (sin slashes). */
export function getBackendTriajeBase(): string {
  const raw = process.env.BACKEND_TRIAJE_PATH?.trim();
  const segment = (raw || 'triaje').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** Prefijo de la API de médicos (sin slashes). */
export function getBackendMedicoBase(): string {
  const raw = process.env.BACKEND_MEDICO_PATH?.trim();
  const segment = (raw || 'api/medico').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** GET tablas maestras — tipo de documento. */
export function getBackendTipoDocumentoUrl(): string {
  const raw = process.env.BACKEND_TIPO_DOCUMENTO_PATH?.trim();
  const segment = (raw || 'api/tablas-maestras/tipo-documento').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** API de pacientes (`/api/paciente`). */
export function getBackendPacienteBase(): string {
  const raw = process.env.BACKEND_PACIENTE_PATH?.trim();
  const segment = (raw || 'api/paciente').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}
