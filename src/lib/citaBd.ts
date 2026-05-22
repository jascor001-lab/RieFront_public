/**
 * Contrato de citas con Nest: `POST/GET/PATCH /cita` (CreateCitaDto / UpdateCitaDto).
 */

import {
  prioridadDesdeBackend,
  prioridadParaBackend,
  type CitaPrioridad,
} from '@/lib/citaPrioridad';
import { especialidadIdParaApi, especialidadIdValido } from '@/lib/especialidadApi';

export type CitaPrioridadBackend = 'BAJA' | 'MEDIA' | 'ALTA';
export type CitaEstadoBackend = 'PROGRAMADA' | 'ATENDIDA' | 'CANCELADA';

export type CitaInput = {
  paciente?: string | null;
  pacienteId?: string | null;
  dniPaciente?: string | null;
  tipoDocumento?: string | null;
  tipoDocumentoId?: number | null;
  especialidadId?: string | null;
  doctorEspecialista?: string | null;
  medicoBackendId?: string | null;
  fechaCita?: string | null;
  horaCita?: string | null;
  duracionMinutos?: number | null;
  estado?: CitaEstadoBackend | string | null;
  prioridad?: CitaPrioridad | string | null;
  observaciones?: string | null;
  notas?: string | null;
  motivoCancelacion?: string | null;
};

/** Body exacto de Swagger `CreateCitaDto`. */
export type CitaNestPostPayload = {
  especialidad_id: string;
  fh_inicio: string;
  fh_fin: string;
  prioridad?: CitaPrioridadBackend;
  estado_cita?: CitaEstadoBackend;
  observaciones?: string;
  paciente_id?: string;
};

export type CitaNestPatchPayload = Partial<CitaNestPostPayload> & {
  motivo_cancelacion?: string;
};

const toText = (value: unknown): string => String(value ?? '').trim();

const DURACION_DEFAULT_MIN = 60;

export function estadoCitaParaBackend(raw: unknown): CitaEstadoBackend {
  const s = toText(raw).toUpperCase();
  if (s === 'ATENDIDA' || s === 'COMPLETADA' || s === 'COMPLETADO') {
    return 'ATENDIDA';
  }
  if (s === 'CANCELADA' || s === 'CANCELADO') return 'CANCELADA';
  return 'PROGRAMADA';
}

/** UI → estado Nest al crear o mientras el seguimiento está en curso. */
export function estadoCitaUiToBackend(estadoUi: string): CitaEstadoBackend {
  const s = estadoUi.toLowerCase();
  if (s === 'completada') return 'ATENDIDA';
  if (s === 'cancelada') return 'CANCELADA';
  /** Confirmada / pendiente = aún no atendida en Nest (sigue en cola). */
  return 'PROGRAMADA';
}

/** Nest → etiqueta UI en listados. */
export function estadoCitaDesdeBackend(raw: unknown): 'Pendiente' | 'Confirmada' | 'Cancelada' | 'Completada' {
  const s = toText(raw).toUpperCase();
  if (s === 'CANCELADA') return 'Cancelada';
  if (s === 'ATENDIDA') return 'Completada';
  if (s === 'PROGRAMADA') return 'Pendiente';
  if (s === 'PENDIENTE' || s === 'EN_ESPERA' || s === 'EN_COLA' || s === 'EN COLA') return 'Pendiente';
  if (s === 'CONFIRMADA') return 'Confirmada';
  const legado = toText(raw).toLowerCase();
  if (legado === 'confirmada' || legado === 'confirmado') return 'Confirmada';
  if (legado === 'completada' || legado === 'completado') return 'Completada';
  if (legado === 'cancelada' || legado === 'cancelado') return 'Cancelada';
  return 'Pendiente';
}

export function normalizarHoraCita(raw: string): string {
  const s = toText(raw);
  if (!s) return '';
  const m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return s;
  const hh = String(Number.parseInt(m[1], 10)).padStart(2, '0');
  const mm = m[2];
  const ss = m[3] ?? '00';
  return `${hh}:${mm}:${ss}`;
}

export function normalizarFechaCitaIso(raw: string): string {
  const s = toText(raw);
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parts = s.split('/');
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts;
    if (dd && mm && yyyy) {
      return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
    }
  }
  return s;
}

/** ISO 8601 para `fh_inicio` / `fh_fin` desde fecha yyyy-mm-dd y hora HH:mm. */
export function buildFhRangeIso(
  fechaIso: string,
  hora: string,
  duracionMinutos = DURACION_DEFAULT_MIN
): { fh_inicio: string; fh_fin: string } | null {
  const fecha = normalizarFechaCitaIso(fechaIso);
  const horaNorm = normalizarHoraCita(hora).slice(0, 5);
  if (!fecha || !horaNorm) return null;
  const inicio = new Date(`${fecha}T${horaNorm}:00`);
  if (!Number.isFinite(inicio.getTime())) return null;
  const fin = new Date(inicio.getTime() + duracionMinutos * 60_000);
  return { fh_inicio: inicio.toISOString(), fh_fin: fin.toISOString() };
}

export function parseFhInicioADisplay(fhInicio: string): { fecha: string; hora: string } {
  const s = toText(fhInicio);
  if (!s) return { fecha: '', hora: '' };
  const d = new Date(s.includes('T') ? s : s.replace(' ', 'T'));
  if (!Number.isFinite(d.getTime())) return { fecha: '', hora: '' };
  const fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return { fecha, hora };
}

const RE_DOCTOR_OBS = /Doctor:\s*([^\n]+)/i;
const RE_MOTIVO_OBS = /\[Cancelada\]\s*([^\n]+)/i;

export function doctorDesdeObservaciones(obs: string): string {
  const m = toText(obs).match(RE_DOCTOR_OBS);
  return m?.[1]?.trim() ?? '';
}

export function motivoDesdeObservaciones(obs: string): string {
  const m = toText(obs).match(RE_MOTIVO_OBS);
  return m?.[1]?.trim() ?? '';
}

export function buildObservacionesCita(doctor: string, notas: string, medicoId?: string): string {
  const doc = toText(doctor);
  const n = toText(notas);
  const idMed = toText(medicoId);
  const partes: string[] = [];
  if (doc) {
    partes.push(idMed ? `Doctor: ${doc} (id: ${idMed})` : `Doctor: ${doc}`);
  }
  if (n) partes.push(n);
  return partes.join('. ') || 'Cita registrada desde MoliRie';
}

export function validarCitaInput(form: CitaInput): string | null {
  if (!especialidadIdValido(form.especialidadId)) {
    return 'Selecciona una especialidad del catálogo.';
  }
  if (!toText(form.pacienteId) && !toText(form.dniPaciente)) {
    return 'Paciente no identificado (documento o paciente_id).';
  }
  if (!toText(form.doctorEspecialista)) {
    return 'Selecciona el médico disponible para la especialidad.';
  }
  const fecha = normalizarFechaCitaIso(toText(form.fechaCita));
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return 'Fecha de cita inválida.';
  const hora = normalizarHoraCita(toText(form.horaCita));
  if (!hora) return 'Hora de cita es obligatoria.';
  return null;
}

export function buildCitaNestPostPayload(form: CitaInput): CitaNestPostPayload | null {
  const espId = especialidadIdParaApi(form.especialidadId);
  if (!especialidadIdValido(espId)) return null;

  const rango = buildFhRangeIso(
    toText(form.fechaCita),
    toText(form.horaCita),
    Number(form.duracionMinutos) > 0 ? Number(form.duracionMinutos) : DURACION_DEFAULT_MIN
  );
  if (!rango) return null;

  const pacienteId = toText(form.pacienteId);
  const observaciones = buildObservacionesCita(
    toText(form.doctorEspecialista),
    toText(form.observaciones ?? form.notas),
    toText(form.medicoBackendId)
  );

  const payload: CitaNestPostPayload = {
    especialidad_id: espId,
    fh_inicio: rango.fh_inicio,
    fh_fin: rango.fh_fin,
    prioridad: prioridadParaBackend(form.prioridad ?? 'normal'),
    estado_cita: estadoCitaParaBackend(form.estado ?? 'PROGRAMADA'),
    observaciones,
  };
  if (pacienteId) payload.paciente_id = pacienteId;
  return payload;
}

export function buildCitaNestPatchReprogramar(
  fechaIso: string,
  hora: string,
  duracionMinutos = DURACION_DEFAULT_MIN
): Pick<CitaNestPatchPayload, 'fh_inicio' | 'fh_fin'> | null {
  const rango = buildFhRangeIso(fechaIso, hora, duracionMinutos);
  if (!rango) return null;
  return { fh_inicio: rango.fh_inicio, fh_fin: rango.fh_fin };
}

/** Marca la cita como atendida (UI: Completada) tras guardar la consulta en Historias. */
export function buildCitaNestPatchAtender(): CitaNestPatchPayload {
  return { estado_cita: 'ATENDIDA' };
}

/** PATCH Nest: cita atendida solo cuando el seguimiento clínico quedó guardado. */
export async function patchCitaComoAtendidaEnBackend(
  backendId: string
): Promise<{ ok: boolean; message?: string }> {
  const id = toText(backendId);
  if (!id) return { ok: false, message: 'ID de cita inválido.' };
  try {
    const res = await fetch(`/api/cita/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildCitaNestPatchAtender()),
      cache: 'no-store',
    });
    if (res.ok || res.status === 404 || res.status === 405) {
      return { ok: res.ok };
    }
    const body = await res.json().catch(() => ({}));
    const msg =
      typeof (body as { message?: unknown })?.message === 'string'
        ? (body as { message: string }).message
        : `No se pudo actualizar la cita (${res.status}).`;
    return { ok: false, message: msg };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'No se pudo conectar para actualizar la cita.',
    };
  }
}

export function buildCitaNestPatchCancelar(motivo: string, observacionesActuales?: string): CitaNestPatchPayload {
  const motivoTrim = toText(motivo);
  const base = toText(observacionesActuales);
  const linea = `[Cancelada] ${motivoTrim}`;
  return {
    estado_cita: 'CANCELADA',
    observaciones: base ? `${base}\n${linea}` : linea,
  };
}

/** ¿El body ya viene en formato Nest (proxy directo)? */
export function esPayloadNestCita(body: Record<string, unknown>): boolean {
  return (
    especialidadIdValido(body.especialidad_id) &&
    typeof body.fh_inicio === 'string' &&
    typeof body.fh_fin === 'string'
  );
}

export function citaInputDesdeBody(body: Record<string, unknown>): CitaInput {
  if (esPayloadNestCita(body)) {
    const { fecha, hora } = parseFhInicioADisplay(toText(body.fh_inicio));
    return {
      pacienteId: toText(body.paciente_id),
      especialidadId: especialidadIdParaApi(body.especialidad_id),
      fechaCita: fecha,
      horaCita: hora,
      doctorEspecialista: doctorDesdeObservaciones(toText(body.observaciones)),
      prioridad: prioridadDesdeBackend(body.prioridad),
      estado: toText(body.estado_cita) || 'PROGRAMADA',
      observaciones: toText(body.observaciones),
      motivoCancelacion: motivoDesdeObservaciones(toText(body.observaciones)),
    };
  }

  return {
    paciente: toText(body.paciente ?? body.nombre_paciente),
    pacienteId: toText(body.paciente_id ?? body.pacienteId),
    dniPaciente: toText(body.dni_paciente ?? body.dni ?? body.numero_documento),
    tipoDocumento: toText(body.tipo_documento),
    tipoDocumentoId:
      typeof body.tipo_documento_id === 'number'
        ? body.tipo_documento_id
        : Number(body.tipo_documento_id) || null,
    especialidadId:
      especialidadIdValido(body.especialidad_id ?? body.especialidadId)
        ? especialidadIdParaApi(body.especialidad_id ?? body.especialidadId)
        : null,
    doctorEspecialista: toText(body.doctor_especialista ?? body.terapeuta ?? body.medico),
    medicoBackendId: toText(body.medico_id ?? body.medicoBackendId),
    fechaCita: toText(body.fecha_cita ?? body.fecha ?? body.fh_inicio),
    horaCita: toText(body.hora_cita ?? body.hora),
    duracionMinutos: Number(body.duracion_minutos) || DURACION_DEFAULT_MIN,
    estado: toText(body.estado_cita ?? body.estado) || 'PROGRAMADA',
    prioridad: prioridadDesdeBackend(body.prioridad ?? body.prioridad_cita),
    observaciones: toText(body.observaciones ?? body.notas),
    notas: toText(body.notas ?? body.observaciones),
    motivoCancelacion: toText(body.motivo_cancelacion ?? body.motivoCancelacion),
  };
}

/** @deprecated usar buildCitaNestPostPayload */
export function buildCitaPostPayload(form: CitaInput): CitaNestPostPayload {
  const p = buildCitaNestPostPayload(form);
  if (!p) {
    throw new Error('Datos insuficientes para crear la cita');
  }
  return p;
}

/** @deprecated usar buildCitaNestPatchCancelar */
export function buildCitaCancelPayload(motivo: string, notasActuales?: string): CitaNestPatchPayload {
  return buildCitaNestPatchCancelar(motivo, notasActuales);
}
