/** Consulta inicial del seguimiento — contrato Nest `POST /consulta` (CreateConsultaDto). */

import { parsearAlergiasDesdeConsulta } from '@/lib/alergiaPacienteBd';
import { calcularImcDesdePesoTalla, toNumberOrNull, toTextOrNull } from '@/lib/registroSeguimientoBd';

export type EstadoConsultaBackend = 'EN_ESPERA' | 'EN_CURSO' | 'FINALIZADA';

/** Valores Nest `CreateConsultaDto.estado_paciente` (Swagger). */
export type EstadoPacienteBackend = 'ALTERADO' | 'TRANQUILO' | 'ESTABLE' | 'CRITICO';

export const ESTADOS_PACIENTE_CONSULTA: EstadoPacienteBackend[] = [
  'TRANQUILO',
  'ESTABLE',
  'ALTERADO',
  'CRITICO',
];

export const OPCIONES_ESTADO_PACIENTE_CONSULTA: { value: EstadoPacienteBackend; label: string }[] = [
  { value: 'TRANQUILO', label: 'Regulado / colaborador' },
  { value: 'ESTABLE', label: 'Estable' },
  { value: 'ALTERADO', label: 'Desregulado / en activación' },
  { value: 'CRITICO', label: 'Alta intensidad / requiere contención' },
];

/** Opciones del bloque «Condición del paciente» (expediente, debajo de alergias). */
export const OPCIONES_CONDICION_PACIENTE_EXPEDIENTE: { value: string; label: string }[] = [
  { value: 'Estable', label: 'Estable en el programa' },
  { value: 'En observación', label: 'En seguimiento estrecho' },
  { value: 'Crítico', label: 'Prioridad alta / riesgo elevado' },
];

export const CONDICION_PACIENTE_DEFAULT = 'Estable';

export function normalizarCondicionPacienteExpediente(raw: unknown): string {
  const v = String(raw ?? '').trim();
  const hit = OPCIONES_CONDICION_PACIENTE_EXPEDIENTE.find(
    (o) => o.value.toLowerCase() === v.toLowerCase() || o.label.toLowerCase() === v.toLowerCase()
  );
  return hit?.value ?? CONDICION_PACIENTE_DEFAULT;
}

/** Extrae texto clínico de las notas de cita (sin metadatos de doctor/UUID). */
export function motivoClinicoDesdeNotasCita(notas: string): string {
  let t = String(notas ?? '').trim();
  if (!t || t === '-') return '';
  t = t
    .replace(
      /^Doctor:\s*[^(\n]+?\(id:\s*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\)\s*\.?\s*/i,
      ''
    )
    .trim();
  t = t.replace(/^Doctor:\s*[^\n.]+\.?\s*/i, '').trim();
  return t;
}

export function normalizarEstadoPacienteConsulta(raw: unknown): EstadoPacienteBackend {
  const v = String(raw ?? '')
    .trim()
    .toUpperCase();
  if (v === 'OBSERVACION' || v === 'EN_OBSERVACION') return 'ALTERADO';
  if (ESTADOS_PACIENTE_CONSULTA.includes(v as EstadoPacienteBackend)) {
    return v as EstadoPacienteBackend;
  }
  return 'TRANQUILO';
}

/** Formulario UI (pestaña 1. Consulta). */
export type EvaluacionSeguimientoInput = {
  dni?: string | null;
  peso?: string | number | null;
  talla?: string | number | null;
  temperatura?: string | number | null;
  imc?: string | number | null;
  motivoConsulta?: string | null;
  /** Solo UI local; no se envía a POST /consulta. */
  medicamentos?: string | null;
  diagnosticoCie10?: string | null;
  /** Nombre OMS (solo UI; no se envía a POST /consulta). */
  diagnosticoCie10Nombre?: string | null;
  estadoConsulta?: EstadoConsultaBackend;
  /** Solo UI / lectura desde BD si el backend lo devuelve; no se envía en POST /consulta. */
  estadoPaciente?: EstadoPacienteBackend;
  /** Condición clínica del expediente (`POST /api/paciente/{id}/condiciones`). */
  condicionPaciente?: string | null;
};

/** Body exacto para `POST /consulta` (CreateConsultaDto). */
export type ConsultaPostPayload = {
  estado_consulta: EstadoConsultaBackend;
  medico_id: string;
  paciente_id: string;
  motivo?: string | null;
  peso?: number;
  talla?: number;
  temperatura?: number;
  diagnostico_cie10?: string | null;
  cita_id?: string;
};

/** Evita duplicar prefijos y JSON de alergias al re-guardar una consulta cargada desde BD. */
function motivoConsultaTextoLimpio(raw: string): string {
  let t = motivoClinicoDesdeNotasCita(raw) || raw.trim();
  const prefijado = t.match(/^Motivo de consulta:\s*([\s\S]+)$/i);
  if (prefijado) t = prefijado[1].trim();
  t = t.replace(/\n?Alergias:\s*\[[\s\S]*?\]\s*/gi, '').trim();
  t = t.replace(/\n?Alergias\s*\(paciente\):\s*[^\n]*/gi, '').trim();
  t = t.replace(/\n?__SIN_ALERGIAS__[^\n]*/gi, '').trim();
  t = t.replace(/\n?Tipo de alergia:\s*[^\n]*/gi, '').trim();
  return t;
}

/** Solo motivo de consulta en `POST /consulta` (alergias y condición van en endpoints del paciente). */
function motivoConsultaComoTexto(form: EvaluacionSeguimientoInput): string | undefined {
  const motivo = toTextOrNull(form.motivoConsulta);
  if (!motivo) return undefined;
  const limpio = motivoConsultaTextoLimpio(motivo);
  return limpio || undefined;
}

/** Valida alergias y campos mínimos de la consulta. */
export function validarEvaluacionSeguimientoParaBd(
  form: EvaluacionSeguimientoInput
): string | null {
  const peso = toNumberOrNull(form.peso);
  const talla = toNumberOrNull(form.talla);
  if (peso != null && (peso < 1 || peso > 350)) {
    return 'El peso debe estar entre 1 y 350 kg.';
  }
  if (talla != null && (talla < 0.5 || talla > 2.5)) {
    return 'La estatura debe estar entre 50 y 250 cm.';
  }
  const temp = toNumberOrNull(form.temperatura);
  if (temp != null && (temp < 34 || temp > 42)) {
    return 'La temperatura corporal debe estar entre 34 y 42 °C.';
  }
  return null;
}

export function buildConsultaPostPayload(
  form: EvaluacionSeguimientoInput,
  ids: { pacienteId: string; medicoId: string; citaId?: string | null }
): ConsultaPostPayload {
  const peso = toNumberOrNull(form.peso);
  const talla = toNumberOrNull(form.talla);
  const temperatura = toNumberOrNull(form.temperatura);
  const motivo = motivoConsultaComoTexto(form);
  const cie10 = toTextOrNull(form.diagnosticoCie10);
  const citaId = ids.citaId?.trim();

  const payload: ConsultaPostPayload = {
    estado_consulta: form.estadoConsulta ?? 'EN_ESPERA',
    medico_id: ids.medicoId.trim(),
    paciente_id: ids.pacienteId.trim(),
    motivo: motivo ?? null,
  };

  if (peso != null) payload.peso = peso;
  if (talla != null) payload.talla = talla;
  if (temperatura != null) payload.temperatura = temperatura;
  if (cie10) payload.diagnostico_cie10 = cie10;
  if (citaId) payload.cita_id = citaId;

  return payload;
}

/** Arma el body si el cliente ya envió campos snake_case del DTO. */
export function consultaPostPayloadDesdeRecord(
  record: Record<string, unknown>,
  ids: { pacienteId: string; medicoId: string; citaId?: string | null }
): ConsultaPostPayload {
  if (record.estado_consulta != null && record.motivo !== undefined) {
    const payload: ConsultaPostPayload = {
      estado_consulta: (record.estado_consulta as EstadoConsultaBackend) ?? 'EN_ESPERA',
      medico_id: String(record.medico_id ?? ids.medicoId).trim(),
      paciente_id: String(record.paciente_id ?? ids.pacienteId).trim(),
      motivo: toTextOrNull(record.motivo),
    };
    const peso = toNumberOrNull(record.peso);
    const talla = toNumberOrNull(record.talla);
    const temperatura = toNumberOrNull(record.temperatura);
    if (peso != null) payload.peso = peso;
    if (talla != null) payload.talla = talla;
    if (temperatura != null) payload.temperatura = temperatura;
    const cie10 = toTextOrNull(record.diagnostico_cie10);
    if (cie10) payload.diagnostico_cie10 = cie10;
    const citaId = String(record.cita_id ?? ids.citaId ?? '').trim();
    if (citaId) payload.cita_id = citaId;
    return payload;
  }
  return buildConsultaPostPayload(
    {
      peso: record.peso as EvaluacionSeguimientoInput['peso'],
      talla: record.talla as EvaluacionSeguimientoInput['talla'],
      temperatura: record.temperatura as EvaluacionSeguimientoInput['temperatura'],
      motivoConsulta: toTextOrNull(record.motivoConsulta) ?? toTextOrNull(record.motivo),
      diagnosticoCie10: toTextOrNull(record.diagnostico_cie10),
      estadoConsulta: record.estado_consulta as EvaluacionSeguimientoInput['estadoConsulta'],
    },
    ids
  );
}

export function evaluacionSeguimientoVacio(): EvaluacionSeguimientoInput {
  return {
    dni: '',
    peso: '',
    talla: '',
    temperatura: '',
    imc: '',
    motivoConsulta: '',
    medicamentos: '',
    diagnosticoCie10: '',
    diagnosticoCie10Nombre: '',
    estadoConsulta: 'EN_ESPERA',
    condicionPaciente: CONDICION_PACIENTE_DEFAULT,
  };
}

function lineasDesdeConsultaApi(item: Record<string, unknown>): string[] {
  if (Array.isArray(item.medic_adminis_antes)) {
    return (item.medic_adminis_antes as unknown[]).map(String).filter(Boolean);
  }
  const motivo = toTextOrNull(item.motivo);
  if (!motivo) return [];
  const tieneFormatoEstructurado =
    /Motivo de consulta:/i.test(motivo) ||
    /Condición inmunológica:/i.test(motivo) ||
    /Alergias:\s*\[/i.test(motivo) ||
    /__SIN_ALERGIAS__/i.test(motivo);
  if (tieneFormatoEstructurado) {
    return motivo
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const partido = motivo.match(/^([\s\S]+?)(?:\.\s*)?Medicamentos:\s*([\s\S]+)$/i);
  if (partido) {
    const lineas: string[] = [`Motivo de consulta: ${partido[1].trim()}`];
    partido[2]
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((m) => lineas.push(m));
    return lineas;
  }
  return [`Motivo de consulta: ${motivo}`];
}

export function mapConsultaDesdeApi(item: Record<string, unknown>): EvaluacionSeguimientoInput {
  const peso = toNumberOrNull(item.peso);
  const talla = toNumberOrNull(item.talla);
  const imc = calcularImcDesdePesoTalla(peso, talla);

  const meds = lineasDesdeConsultaApi(item);

  let motivoConsulta = '';
  for (const line of meds) {
    const mMotivo =
      line.match(/^Motivo de consulta:\s*(.+)$/i) ??
      line.match(/^Condición inmunológica:\s*(.+)$/i);
    if (mMotivo) motivoConsulta = motivoConsultaTextoLimpio(mMotivo[1].trim());
  }
  if (!motivoConsulta) {
    const motivoRaw = toTextOrNull(item.motivo);
    if (motivoRaw) motivoConsulta = motivoConsultaTextoLimpio(motivoRaw);
  }
  const { medicamentosLines } = parsearAlergiasDesdeConsulta(meds);
  const medicamentosLimpios = medicamentosLines.filter(
    (line) =>
      !/^Motivo de consulta:/i.test(line) &&
      !/^Alergias\s*\(/i.test(line) &&
      !/^Alergias:/i.test(line) &&
      !/^__SIN_ALERGIAS__/i.test(line) &&
      !/^Tipo de alergia:/i.test(line)
  );

  return {
    dni: '',
    peso: peso != null ? String(peso) : '',
    talla: talla != null ? String(talla) : '',
    temperatura: item.temperatura != null ? String(item.temperatura) : '',
    imc: imc != null ? String(imc) : '',
    motivoConsulta,
    medicamentos: medicamentosLimpios.join('\n'),
    estadoConsulta: (item.estado_consulta as EstadoConsultaBackend) ?? 'EN_ESPERA',
    estadoPaciente: normalizarEstadoPacienteConsulta(item.estado_paciente),
    diagnosticoCie10: toTextOrNull(item.diagnostico_cie10) ?? '',
    diagnosticoCie10Nombre: '',
  };
}

export function extractConsultaPorPacienteId(
  payload: unknown,
  pacienteId: string
): Record<string, unknown> | null {
  const idNorm = pacienteId.trim().toLowerCase();
  if (!idNorm) return null;

  const match = (item: Record<string, unknown>) =>
    String(item.paciente_id ?? item.pacienteId ?? '')
      .trim()
      .toLowerCase() === idNorm;

  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).value)
      ? ((payload as Record<string, unknown>).value as unknown[])
      : payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).data)
        ? ((payload as Record<string, unknown>).data as unknown[])
        : payload && typeof payload === 'object'
          ? [payload]
          : [];

  let latest: Record<string, unknown> | null = null;
  let latestMs = 0;

  for (const raw of list) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    if (!match(item)) continue;
    const ts = String(item.updated_at ?? item.fecha_actualizacion ?? item.created_at ?? '').trim();
    const ms = ts ? new Date(ts.replace(' ', 'T')).getTime() : 0;
    if (!latest || ms >= latestMs) {
      latest = item;
      latestMs = ms;
    }
  }
  return latest;
}

export type ConsultaPacienteItem = {
  id: string;
  fecha: string;
  motivo: string;
  estadoConsulta: string;
};

function filasConsultaDesdePayload(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  }
  if (payload && typeof payload === 'object') {
    const o = payload as Record<string, unknown>;
    if (Array.isArray(o.value)) {
      return o.value.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
    }
    if (Array.isArray(o.data)) {
      return o.data.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
    }
    return [o];
  }
  return [];
}

/** Todas las consultas de un paciente (más reciente primero). */
export function extractConsultasPorPacienteId(
  payload: unknown,
  pacienteId: string
): ConsultaPacienteItem[] {
  const idNorm = pacienteId.trim().toLowerCase();
  if (!idNorm) return [];

  const items: { row: Record<string, unknown>; ms: number }[] = [];
  for (const item of filasConsultaDesdePayload(payload)) {
    const pid = String(item.paciente_id ?? item.pacienteId ?? '')
      .trim()
      .toLowerCase();
    if (pid !== idNorm) continue;
    const id = String(item.id ?? '').trim();
    if (!id) continue;
    const ts = String(
      item.updated_at ?? item.fecha_actualizacion ?? item.created_at ?? item.fecha ?? ''
    ).trim();
    const ms = ts ? new Date(ts.replace(' ', 'T')).getTime() : 0;
    const motivoRaw = toTextOrNull(item.motivo) ?? '';
    const motivo = motivoConsultaTextoLimpio(motivoRaw) || motivoRaw.slice(0, 80);
    items.push({
      row: item,
      ms,
    });
  }

  items.sort((a, b) => b.ms - a.ms);
  return items.map(({ row, ms }, i) => {
    const fecha =
      String(row.updated_at ?? row.created_at ?? row.fecha ?? '').trim() ||
      (ms ? new Date(ms).toLocaleString('es-PE', { timeZone: 'America/Lima' }) : '');
    return {
      id: String(row.id ?? '').trim(),
      fecha,
      motivo: motivoConsultaTextoLimpio(toTextOrNull(row.motivo) ?? '') || 'Consulta',
      estadoConsulta: String(row.estado_consulta ?? row.estadoConsulta ?? '').trim(),
    };
  });
}

export function etiquetaConsultaEnLista(c: ConsultaPacienteItem, index: number): string {
  const f = c.fecha ? c.fecha.slice(0, 16) : `Atención ${index + 1}`;
  const mot = c.motivo.length > 48 ? `${c.motivo.slice(0, 48)}…` : c.motivo;
  return `${f} — ${mot}`;
}
