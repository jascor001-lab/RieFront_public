import {
  buildConsultaPostPayload,
  evaluacionSeguimientoVacio,
  extractConsultaPorPacienteId,
  mapConsultaDesdeApi,
  validarEvaluacionSeguimientoParaBd,
  type EvaluacionSeguimientoInput,
} from '@/lib/consultaBd';
import {
  registrarAlergiasPendientesEnBd,
  cargarAlergiasPacienteDesdeBd,
} from '@/lib/alergiaPacienteApi';
import {
  condicionActivaPacienteDesdeBd,
  registrarCondicionPacienteSiCambio,
} from '@/lib/condicionPacienteApi';
import { formatBackendErrorMessage } from '@/lib/backendSync';
import { parseMedicosApi } from '@/lib/backendSync';
import {
  consultarPacientePorDocumento,
  extraerIdPacienteDeRespuesta,
} from '@/lib/tipoDocumento';

const API_CONSULTA = '/api/consulta';

export type GuardarEvaluacionOptions = {
  pacienteId: string;
  medicoId?: string | null;
  citaId?: string | null;
};

async function resolverMedicoId(medicoIdHint?: string | null): Promise<string> {
  const hint = medicoIdHint?.trim();
  if (hint) return hint;

  try {
    const res = await fetch('/api/medico', { method: 'GET', cache: 'no-store' });
    if (!res.ok) throw new Error('No se pudo listar médicos.');
    const body = await res.json().catch(() => []);
    const medicos = parseMedicosApi(body);
    const activo = medicos.find((m) => m.estado === 'Activo' && m.backendId);
    if (activo?.backendId) return activo.backendId;
    const cualquiera = medicos.find((m) => m.backendId);
    if (cualquiera?.backendId) return cualquiera.backendId;
  } catch {
    /* siguiente */
  }

  throw new Error(
    'No hay médico con ID en el sistema. Registre un médico activo en el módulo Médicos.'
  );
}

export async function resolverPacienteIdPorDni(
  dni: string,
  tipoDocumentoId?: number,
  codigoDoc?: string
): Promise<string | null> {
  const dniTrim = dni.trim();
  if (!dniTrim) return null;

  if (tipoDocumentoId && tipoDocumentoId > 0) {
    const r = await consultarPacientePorDocumento(codigoDoc ?? 'DNI', dniTrim, tipoDocumentoId);
    if (r.existe && r.data) {
      const id = extraerIdPacienteDeRespuesta(r.data);
      if (id) return id;
    }
  }

  const res = await fetch('/api/paciente', { method: 'GET', cache: 'no-store' });
  if (!res.ok) return null;
  const body = await res.json().catch(() => []);
  const norm = dniTrim.replace(/\D/g, '');
  const rows = Array.isArray(body)
    ? body
    : body && typeof body === 'object' && Array.isArray((body as Record<string, unknown>).value)
      ? ((body as Record<string, unknown>).value as unknown[])
      : [];

  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    const doc = String(row.numero_documento ?? row.dni ?? '').replace(/\D/g, '');
    if (doc === norm) {
      const id = extraerIdPacienteDeRespuesta(row);
      if (id) return id;
    }
  }
  return null;
}

export async function cargarEvaluacionPorPacienteId(
  pacienteId: string
): Promise<EvaluacionSeguimientoInput | null> {
  const id = pacienteId.trim();
  if (!id) return null;

  const res = await fetch(`/api/consulta/paciente/${encodeURIComponent(id)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  const item =
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : extractConsultaPorPacienteId(body, id);
  if (!item) return null;
  const evaluacion = mapConsultaDesdeApi(item);
  try {
    const alergiasBd = await cargarAlergiasPacienteDesdeBd(id);
    return { ...evaluacion, alergias: alergiasBd.alergias, sinAlergias: alergiasBd.sinAlergias };
  } catch {
    return evaluacion;
  }
}

export async function cargarEvaluacionPorDni(
  dni: string,
  tipoDocumentoId?: number,
  codigoDoc?: string
): Promise<EvaluacionSeguimientoInput | null> {
  const pacienteId = await resolverPacienteIdPorDni(dni, tipoDocumentoId, codigoDoc);
  if (!pacienteId) return null;
  const evaluacion = await cargarEvaluacionPorPacienteId(pacienteId);
  return evaluacion ? { ...evaluacion, dni: dni.trim() } : null;
}

export type GuardarEvaluacionResult = { warning?: string; consultaId?: string };

/** Formulario vacío para nueva consulta: alergias y condición del expediente; signos y motivo vacíos. */
export async function inicializarFormularioConsultaNueva(
  pacienteId: string,
  dni: string
): Promise<EvaluacionSeguimientoInput> {
  const base: EvaluacionSeguimientoInput = {
    ...evaluacionSeguimientoVacio(),
    dni: dni.trim(),
  };

  const pid = pacienteId.trim();
  if (!pid) return base;

  try {
    const alergiasBd = await cargarAlergiasPacienteDesdeBd(pid);
    base.alergias = alergiasBd.alergias;
    base.sinAlergias = alergiasBd.sinAlergias;
  } catch {
    /* sin alergias previas */
  }

  try {
    const condicionBd = await condicionActivaPacienteDesdeBd(pid);
    if (condicionBd?.descripcion) {
      base.condicionPaciente = condicionBd.descripcion;
    }
  } catch {
    /* sin condición previa */
  }

  return base;
}

export async function guardarEvaluacionEnBd(
  form: EvaluacionSeguimientoInput,
  options: GuardarEvaluacionOptions
): Promise<GuardarEvaluacionResult> {
  const pacienteId = options.pacienteId?.trim();
  if (!pacienteId) {
    throw new Error('No se encontró el ID del paciente. Valide el documento en admisión.');
  }

  const validacion = validarEvaluacionSeguimientoParaBd(form);
  if (validacion) throw new Error(validacion);

  const motivo = String(form.motivoConsulta ?? '').trim();
  if (!motivo) {
    throw new Error('Indique el motivo de consulta antes de guardar.');
  }

  const medicoId = await resolverMedicoId(options.medicoId);
  const payload = buildConsultaPostPayload(
    { ...form, motivoConsulta: motivo },
    {
      pacienteId,
      medicoId,
      citaId: options.citaId,
    }
  );

  const res = await fetch(API_CONSULTA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const consultaJson = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatBackendErrorMessage(
        consultaJson,
        `No se pudo guardar la consulta en la base de datos (código ${res.status}).`
      )
    );
  }

  const consultaId =
    consultaJson &&
    typeof consultaJson === 'object' &&
    !Array.isArray(consultaJson) &&
    'id' in consultaJson
      ? String((consultaJson as { id?: unknown }).id ?? '').trim()
      : '';

  const avisos: string[] = [];
  const avisoCond = await registrarCondicionPacienteSiCambio(
    pacienteId,
    form.condicionPaciente ?? '',
    consultaId || null
  );
  if (avisoCond) avisos.push(avisoCond);

  const avisoAlergias = await registrarAlergiasPendientesEnBd(
    pacienteId,
    form.alergias ?? [],
    !!form.sinAlergias
  );
  if (avisoAlergias) avisos.push(avisoAlergias);

  if (avisos.length) {
    return {
      warning: `La consulta se guardó en /consulta. ${avisos.join(' ')}`,
      consultaId: consultaId || undefined,
    };
  }
  return { consultaId: consultaId || undefined };
}

/** Compatibilidad con imports anteriores */
export const cargarRegistroSeguimientoPorDni = cargarEvaluacionPorDni;

export async function guardarRegistroSeguimientoEnBd(
  form: EvaluacionSeguimientoInput,
  extra?: { pacienteId?: string; medicoId?: string; citaId?: string }
): Promise<GuardarEvaluacionResult> {
  let pacienteId = extra?.pacienteId?.trim() ?? '';
  if (!pacienteId && form.dni?.trim()) {
    pacienteId = (await resolverPacienteIdPorDni(form.dni.trim())) ?? '';
  }
  if (!pacienteId) {
    throw new Error('No se encontró paciente_id para guardar la consulta.');
  }
  return guardarEvaluacionEnBd(form, {
    pacienteId,
    medicoId: extra?.medicoId,
    citaId: extra?.citaId,
  });
}

export { evaluacionSeguimientoVacio };
