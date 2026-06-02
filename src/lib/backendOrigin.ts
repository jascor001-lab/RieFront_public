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

/** Prefijo de la API de triaje legacy (sin slashes). */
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

/** API de citas Nest (`/cita`, sin prefijo `/api`). */
export function getBackendCitaBase(): string {
  const raw = process.env.BACKEND_CITA_PATH?.trim();
  const segment = (raw || 'cita').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** Catálogo de especialidades (`/especialidad`). */
export function getBackendEspecialidadBase(): string {
  const raw = process.env.BACKEND_ESPECIALIDAD_PATH?.trim();
  const segment = (raw || 'especialidad').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** Evaluación inicial del seguimiento (`/consulta`). */
export function getBackendConsultaBase(): string {
  const raw = process.env.BACKEND_CONSULTA_PATH?.trim();
  const segment = (raw || 'consulta').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** Resultados clínicos vinculados a consulta (`/resultado`). */
export function getBackendResultadoBase(): string {
  const raw = process.env.BACKEND_RESULTADO_PATH?.trim();
  const segment = (raw || 'resultado').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** Catálogo de tipos de alergia (`/catalogo-alergia`). */
export function getBackendCatalogoAlergiaBase(): string {
  const raw = process.env.BACKEND_CATALOGO_ALERGIA_PATH?.trim();
  const segment = (raw || 'catalogo-alergia').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** Contactos de emergencia / apoderado (`/contacto`). */
export function getBackendContactoBase(): string {
  const raw = process.env.BACKEND_CONTACTO_PATH?.trim();
  const segment = (raw || 'contacto').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/** Catálogo de medicamentos (`/medicamento`). */
export function getBackendMedicamentoBase(): string {
  const raw = process.env.BACKEND_MEDICAMENTO_PATH?.trim();
  const segment = (raw || 'medicamento').replace(/^\/+|\/+$/g, '');
  return `${getBackendOrigin()}/${segment}`;
}

/**
 * API OMS / CIE-11 (`/api/v1/icd/search`). Suele estar en otro puerto que Nest.
 * Define `BACKEND_ICD_ORIGIN` (ej. http://192.168.3.19:3005).
 */
export function getBackendIcdOrigin(): string {
  const fromEnv = process.env.BACKEND_ICD_ORIGIN?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/g, '');
  const main = getBackendOrigin();
  if (main) {
    try {
      const url = new URL(main);
      if (url.port === '3006') url.port = '3005';
      return url.origin;
    } catch {
      /* fallback abajo */
    }
  }
  const devFallback =
    process.env.NODE_ENV === 'development' ? 'http://localhost:3005' : '';
  return devFallback;
}

export function getBackendIcdSearchUrl(): string {
  const raw = process.env.BACKEND_ICD_SEARCH_PATH?.trim();
  const segment = (raw || 'api/v1/icd/search').replace(/^\/+|\/+$/g, '');
  return `${getBackendIcdOrigin()}/${segment}`;
}
