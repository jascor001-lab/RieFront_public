/** Utilidades numéricas y alias de tipos para evaluación del seguimiento. */

export type {
  EvaluacionSeguimientoInput,
  RegistroSeguimientoInput,
} from '@/lib/consultaBd';

export type { AlergiaPacienteItem } from '@/lib/alergiaPacienteBd';

export {
  evaluacionSeguimientoVacio,
  evaluacionSeguimientoVacio as registroSeguimientoVacio,
  mapConsultaDesdeApi,
  mapConsultaDesdeApi as mapRegistroDesdeApi,
} from '@/lib/consultaBd';

export const toNumberOrNull = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

export const toTextOrNull = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
};

export function calcularImcDesdePesoTalla(pesoKg: number | null, tallaM: number | null): number | null {
  if (pesoKg == null || tallaM == null || tallaM <= 0) return null;
  return Math.round((pesoKg / (tallaM * tallaM)) * 100) / 100;
}

/** Registro legacy por DNI (triaje); preferir consulta por paciente_id. */
export function extractRegistroPorDni(payload: unknown, dni: string): Record<string, unknown> | null {
  const norm = dni.replace(/\D/g, '');
  if (!payload) return null;

  const docDe = (item: Record<string, unknown>) =>
    String(item.dni ?? item.numero_documento ?? '').replace(/\D/g, '');

  const match = (item: Record<string, unknown>) => {
    const doc = docDe(item);
    return doc === norm || doc.endsWith(norm) || norm.endsWith(doc);
  };

  if (Array.isArray(payload)) {
    for (const it of payload) {
      if (it && typeof it === 'object' && !Array.isArray(it) && match(it as Record<string, unknown>)) {
        return it as Record<string, unknown>;
      }
    }
    return null;
  }

  if (typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return extractRegistroPorDni(obj.data, dni);
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      const dataObj = obj.data as Record<string, unknown>;
      if (match(dataObj)) return dataObj;
    }
    if (match(obj)) return obj;
  }
  return null;
}

export function evaluacionAVistaRecord(form: {
  peso?: string | number | null;
  talla?: string | number | null;
  temperatura?: string | number | null;
  imc?: string | number | null;
  motivoConsulta?: string | null;
  medicamentos?: string | null;
}): Record<string, unknown> {
  return {
    peso: form.peso ?? '',
    talla: form.talla ?? '',
    temperatura: form.temperatura ?? '',
    imc: form.imc ?? '',
    motivo_consulta: form.motivoConsulta ?? '',
    motivoconsulta: form.motivoConsulta ?? '',
    medicamentos: form.medicamentos ?? '',
  };
}
