/**
 * URL base del backend (sin barra final).
 * Configura en `.env.local`: NEXT_PUBLIC_BACKEND_ORIGIN=http://192.168.7.206:3006
 */
export function getBackendOrigin(): string {
  const fromEnv =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BACKEND_ORIGIN?.trim()
      : undefined;
  const fallback = 'http://192.168.3.19:3006';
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

/**
 * Prefijo de la API de médicos (sin slashes).
 * Por defecto `api/medico` (ej. GET http://host:3006/api/medico).
 */
export function getBackendMedicoBase(): string {
  const raw =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BACKEND_MEDICO_PATH?.trim()
      : undefined;
  const segment = (raw || 'api/medico').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** GET tablas maestras — tipo de documento (`/api/tablas-maestras/tipo-documento`). */
export function getBackendTipoDocumentoUrl(): string {
  const raw =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BACKEND_TIPO_DOCUMENTO_PATH?.trim()
      : undefined;
  const segment = (raw || 'api/tablas-maestras/tipo-documento').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/**
 * API de pacientes (`/api/paciente`).
 * Ej. GET http://host:3006/api/paciente
 */
export function getBackendPacienteBase(): string {
  const raw =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BACKEND_PACIENTE_PATH?.trim()
      : undefined;
  const segment = (raw || 'api/paciente').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}
