/** Consulta inicial del seguimiento — contrato Nest `POST /consulta` (CreateConsultaDto). */

import {
  parsearAlergiasDesdeConsulta,
  validarAlergiasPaciente,
  type AlergiaPacienteItem,
} from '@/lib/alergiaPacienteBd';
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
  { value: 'TRANQUILO', label: 'Tranquilo' },
  { value: 'ESTABLE', label: 'Estable' },
  { value: 'ALTERADO', label: 'Alterado' },
  { value: 'CRITICO', label: 'Crítico' },
];

/** @deprecated Use OPCIONES_ESTADO_PACIENTE_CONSULTA */
export const OPCIONES_CONDICION_PACIENTE = OPCIONES_ESTADO_PACIENTE_CONSULTA;

/** Opciones del bloque «Condición del paciente» (expediente, debajo de alergias). */
export const OPCIONES_CONDICION_PACIENTE_EXPEDIENTE: { value: string; label: string }[] = [
  { value: 'Estable', label: 'Estable' },
  { value: 'En observación', label: 'En observación' },
  { value: 'Crítico', label: 'Crítico' },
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
  /** Marca explícita: el paciente no tiene alergias (bloquea el catálogo). */
  sinAlergias?: boolean;
  /** Alergias del paciente (catálogo + severidad + estado). */
  alergias?: AlergiaPacienteItem[];
  /** @deprecated Use `alergias`. */
  tipoAlergiaId?: string | null;
  /** @deprecated Use `alergias`. */
  tipoAlergia?: string | null;
  /** Solo UI local; no se envía a POST /consulta. */
  medicamentos?: string | null;
  diagnosticoCie10?: string | null;
  /** Nombre OMS (solo UI; no se envía a POST /consulta). */
  diagnosticoCie10Nombre?: string | null;
  estadoConsulta?: EstadoConsultaBackend;
  estadoPaciente?: EstadoPacienteBackend;
  /** Condición clínica del expediente (`POST /api/paciente/{id}/condiciones`). Distinta de `estado_paciente` en consulta. */
  condicionPaciente?: string | null;
};

/** Body exacto para `POST /consulta` (CreateConsultaDto). */
export type ConsultaPostPayload = {
  estado_consulta: EstadoConsultaBackend;
  estado_paciente: EstadoPacienteBackend;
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
  const prefijado = t.match(/^Motivo de consulta:\s*(.+)$/is);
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
  const errAlergias = validarAlergiasPaciente(form.alergias ?? [], [], !!form.sinAlergias);
  if (errAlergias) return errAlergias;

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
    estado_paciente: normalizarEstadoPacienteConsulta(form.estadoPaciente),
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
  if (record.estado_consulta != null && record.estado_paciente != null && record.motivo !== undefined) {
    const payload: ConsultaPostPayload = {
      estado_consulta: (record.estado_consulta as EstadoConsultaBackend) ?? 'EN_ESPERA',
      estado_paciente: normalizarEstadoPacienteConsulta(record.estado_paciente),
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
      peso: record.peso,
      talla: record.talla,
      temperatura: record.temperatura,
      motivoConsulta: toTextOrNull(record.motivoConsulta) ?? toTextOrNull(record.motivo),
      diagnosticoCie10: toTextOrNull(record.diagnostico_cie10),
      estadoConsulta: record.estado_consulta as EvaluacionSeguimientoInput['estadoConsulta'],
      estadoPaciente: normalizarEstadoPacienteConsulta(
        record.estado_paciente ?? record.estadoPaciente
      ),
      sinAlergias: Boolean(record.sinAlergias),
      alergias: Array.isArray(record.alergias)
        ? (record.alergias as EvaluacionSeguimientoInput['alergias'])
        : [],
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
    sinAlergias: false,
    alergias: [],
    tipoAlergiaId: '',
    tipoAlergia: '',
    medicamentos: '',
    diagnosticoCie10: '',
    diagnosticoCie10Nombre: '',
    estadoConsulta: 'EN_ESPERA',
    estadoPaciente: 'TRANQUILO',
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
  const partido = motivo.match(/^(.+?)(?:\.\s*)?Medicamentos:\s*(.+)$/is);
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
  const { alergias, medicamentosLines, sinAlergias } = parsearAlergiasDesdeConsulta(meds);
  const medicamentosLimpios = medicamentosLines.filter(
    (line) =>
      !/^Motivo de consulta:/i.test(line) &&
      !/^Alergias\s*\(/i.test(line) &&
      !/^Alergias:/i.test(line) &&
      !/^__SIN_ALERGIAS__/i.test(line) &&
      !/^Tipo de alergia:/i.test(line)
  );

  const tipoAlergiaLegacy = sinAlergias
    ? alergias[0]?.nombre ?? 'No presento alergias'
    : alergias.length === 1
      ? alergias[0].nombre
      : alergias.length > 0
        ? `${alergias.length} alergias`
        : '';

  return {
    dni: '',
    peso: peso != null ? String(peso) : '',
    talla: talla != null ? String(talla) : '',
    temperatura: item.temperatura != null ? String(item.temperatura) : '',
    imc: imc != null ? String(imc) : '',
    motivoConsulta,
    sinAlergias,
    alergias,
    tipoAlergiaId: alergias[0]?.catalogoId ?? '',
    tipoAlergia: tipoAlergiaLegacy,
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

/** Alias legacy */
export type RegistroSeguimientoInput = EvaluacionSeguimientoInput;
export const registroSeguimientoVacio = evaluacionSeguimientoVacio;
export const mapRegistroDesdeApi = mapConsultaDesdeApi;
