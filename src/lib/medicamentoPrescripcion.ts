/**
 * Prescripción de medicamento al paciente (POST /medicamento/paciente).
 */

import type { MedicamentoPacienteItem } from '@/lib/medicamentoPacienteBd';
import type { CreateMedicamentoPacientePayload } from '@/lib/medicamentoPacienteApi';
import { normalizarFechaIso } from '@/lib/fechaPeru';

export type ViaMedicamento =
  | 'ORAL'
  | 'SUBLINGUAL'
  | 'INTRAMUSCULAR'
  | 'INTRAVENOSA'
  | 'TOPICA'
  | 'INHALATORIA'
  | 'RECTAL'
  | 'OFTALMICA'
  | 'OTICA'
  | 'OTRO';

export const OPCIONES_VIA_MEDICAMENTO: { value: ViaMedicamento; label: string }[] = [
  { value: 'ORAL', label: 'Oral' },
  { value: 'SUBLINGUAL', label: 'Sublingual' },
  { value: 'INTRAMUSCULAR', label: 'Intramuscular' },
  { value: 'INTRAVENOSA', label: 'Intravenosa' },
  { value: 'TOPICA', label: 'Tópica' },
  { value: 'INHALATORIA', label: 'Inhalatoria' },
  { value: 'RECTAL', label: 'Rectal' },
  { value: 'OFTALMICA', label: 'Oftálmica' },
  { value: 'OTICA', label: 'Ótica' },
  { value: 'OTRO', label: 'Otra vía' },
];

export type CamposPrescripcionMedicamento = {
  medicamentoId: string;
  medicamentoNombre: string;
  medicamentoDosis: string;
  medicamentoFrecuenciaHoras: string;
  medicamentoVia: ViaMedicamento | '';
  medicamentoFechaInicio: string;
  medicamentoFechaFin: string;
  medicamentoObservaciones: string;
  /** RECETA_ITEM — duración en días */
  medicamentoDuracionDias: string;
  /** RECETA_ITEM — cantidad */
  medicamentoCantidad: string;
};

export function prescripcionMedicamentoVacia(): CamposPrescripcionMedicamento {
  return {
    medicamentoId: '',
    medicamentoNombre: '',
    medicamentoDosis: '',
    medicamentoFrecuenciaHoras: '',
    medicamentoVia: 'ORAL',
    medicamentoFechaInicio: '',
    medicamentoFechaFin: '',
    medicamentoObservaciones: '',
    medicamentoDuracionDias: '',
    medicamentoCantidad: '',
  };
}

export function normalizarViaMedicamento(raw: unknown): ViaMedicamento | '' {
  const v = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
  if (!v) return '';
  const hit = OPCIONES_VIA_MEDICAMENTO.find((o) => o.value === v);
  return hit?.value ?? 'OTRO';
}

/** Convierte fecha ISO del backend a YYYY-MM-DD para input date. */
export function fechaMedicamentoParaInput(raw: unknown): string {
  return normalizarFechaIso(String(raw ?? '').trim());
}

/** Extrae número de horas desde texto guardado ("cada 8 horas", "8", "8h"). */
export function horasDesdeFrecuenciaGuardada(frecuencia: string | undefined): string {
  const f = String(frecuencia ?? '').trim();
  if (!f) return '';
  const m = f.match(/(\d+)\s*(?:h|horas?)/i);
  if (m) return m[1];
  if (/^\d+$/.test(f)) return f;
  return f;
}

export function buildFrecuenciaParaBackend(horas: string): string | undefined {
  const h = horas.trim();
  if (!h) return undefined;
  if (/cada/i.test(h)) return h;
  const n = Number.parseInt(h, 10);
  if (Number.isFinite(n) && n > 0) return `cada ${n} horas`;
  return h;
}

export function validarPrescripcionMedicamento(
  campos: CamposPrescripcionMedicamento
): string | null {
  if (!campos.medicamentoId.trim()) return null;
  if (!campos.medicamentoDosis.trim()) {
    return 'Indique la dosis (cantidad) del medicamento seleccionado.';
  }
  if (!campos.medicamentoVia) {
    return 'Seleccione la vía de administración del medicamento.';
  }
  const ini = campos.medicamentoFechaInicio.trim();
  const fin = campos.medicamentoFechaFin.trim();
  if (ini && fin && fin < ini) {
    return 'La fecha final no puede ser anterior a la fecha de inicio.';
  }
  return null;
}

export function medicamentoPacienteAFormulario(
  hit: MedicamentoPacienteItem
): Partial<CamposPrescripcionMedicamento> {
  return {
    medicamentoId: hit.catalogoId,
    medicamentoNombre: hit.nombre,
    medicamentoDosis: hit.dosis ?? '',
    medicamentoFrecuenciaHoras: horasDesdeFrecuenciaGuardada(hit.frecuencia),
    medicamentoVia: normalizarViaMedicamento(hit.via) || 'ORAL',
    medicamentoFechaInicio: fechaMedicamentoParaInput(hit.fechaInicio),
    medicamentoFechaFin: fechaMedicamentoParaInput(hit.fechaFin),
    medicamentoObservaciones: hit.observaciones ?? '',
  };
}

export function buildPayloadMedicamentoPaciente(
  pacienteId: string,
  consultaId: string,
  campos: CamposPrescripcionMedicamento
): CreateMedicamentoPacientePayload {
  return {
    paciente_id: pacienteId.trim(),
    medicamento_id: campos.medicamentoId.trim(),
    consulta_id: consultaId.trim() || undefined,
    dosis: campos.medicamentoDosis.trim() || undefined,
    frecuencia: buildFrecuenciaParaBackend(campos.medicamentoFrecuenciaHoras),
    via: campos.medicamentoVia || 'ORAL',
    fecha_inicio: campos.medicamentoFechaInicio.trim() || undefined,
    fecha_fin: campos.medicamentoFechaFin.trim() || undefined,
    observaciones: campos.medicamentoObservaciones.trim() || undefined,
    activo: true,
  };
}
