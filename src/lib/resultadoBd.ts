/**
 * Resultado clínico vinculado a una Consulta — contrato Nest `POST/GET /resultado`.
 */

import type { EvolucionApiItem } from '@/lib/evolucionBd';

export type TipoResultadoBackend =
  | 'ALTA'
  | 'CONTROL'
  | 'DERIVACION'
  | 'INTERCONSULTA'
  | 'EMERGENCIA'
  | 'OTRO';

export type ResultadoItem = {
  id: string;
  consultaId?: string;
  diagnostico?: string;
  codigoCie10?: string;
  servicioDerivado?: string;
  tipoResultado?: TipoResultadoBackend;
  indicaciones?: string;
  requiereSeguimiento?: boolean;
  fechaSgteRevision?: string;
  fechaCreacion?: string;
  /** Origen del registro al transformar desde evolución legacy. */
  fuente?: 'resultado' | 'evolucion';
};

export const OPCIONES_TIPO_RESULTADO: { value: TipoResultadoBackend; label: string }[] = [
  { value: 'ALTA', label: 'Alta' },
  { value: 'CONTROL', label: 'Control' },
  { value: 'DERIVACION', label: 'Derivación' },
  { value: 'INTERCONSULTA', label: 'Interconsulta' },
  { value: 'EMERGENCIA', label: 'Emergencia' },
  { value: 'OTRO', label: 'Otro' },
];

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function etiquetaTipoResultado(tipo: TipoResultadoBackend | undefined): string {
  if (!tipo) return '—';
  return OPCIONES_TIPO_RESULTADO.find((o) => o.value === tipo)?.label ?? tipo;
}

export function normalizarTipoResultado(raw: unknown): TipoResultadoBackend {
  const v = str(raw).toUpperCase().replace(/\s+/g, '_');
  const hit = OPCIONES_TIPO_RESULTADO.find((o) => o.value === v);
  if (hit) return hit.value;
  if (v.includes('DERIV')) return 'DERIVACION';
  if (v.includes('INTER')) return 'INTERCONSULTA';
  if (v.includes('EMERG')) return 'EMERGENCIA';
  if (v.includes('CONTROL')) return 'CONTROL';
  if (v.includes('ALTA')) return 'ALTA';
  return 'OTRO';
}

/** Mapea tipo de atención legacy (evolución) → enum Resultado. */
export function tipoResultadoDesdeAtencionLegacy(atencion: string | undefined): TipoResultadoBackend {
  const a = str(atencion).toLowerCase();
  if (!a) return 'CONTROL';
  if (a.includes('emerg')) return 'EMERGENCIA';
  if (a.includes('deriv')) return 'DERIVACION';
  if (a.includes('inter')) return 'INTERCONSULTA';
  if (a.includes('alta')) return 'ALTA';
  return 'CONTROL';
}

function fechaSoloDia(raw: string | undefined): string | undefined {
  const t = str(raw);
  if (!t) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

export function parseResultadoRow(row: Record<string, unknown>): ResultadoItem | null {
  const id = str(row.id);
  if (!id) return null;
  const req = row.requiere_seguimiento ?? row.requiereSeguimiento;
  return {
    id,
    consultaId: str(row.consulta_id ?? row.consultaId) || undefined,
    diagnostico: str(row.diagnostico) || undefined,
    codigoCie10: str(row.codigo_cie10 ?? row.codigoCie10) || undefined,
    servicioDerivado: str(row.servicio_derivado ?? row.servicioDerivado) || undefined,
    tipoResultado: normalizarTipoResultado(row.tipo_resultado ?? row.tipoResultado),
    indicaciones: str(row.indicaciones) || undefined,
    requiereSeguimiento:
      typeof req === 'boolean' ? req : str(req).toLowerCase() === 'true' || str(req) === '1',
    fechaSgteRevision:
      fechaSoloDia(str(row.fecha_sgte_revision ?? row.fechaSgteRevision)) || undefined,
    fechaCreacion: str(row.fecha_creacion ?? row.fechaCreacion ?? row.fecha_hora) || undefined,
    fuente: 'resultado',
  };
}

export function extractFilasResultado(raw: unknown): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    for (const key of ['data', 'value', 'resultados', 'items', 'records']) {
      if (Array.isArray(o[key])) {
        return (o[key] as unknown[]).filter(
          (x): x is Record<string, unknown> => !!x && typeof x === 'object'
        );
      }
    }
  }
  return [];
}

export function parseListaResultadoApi(raw: unknown): ResultadoItem[] {
  return extractFilasResultado(raw)
    .map(parseResultadoRow)
    .filter((x): x is ResultadoItem => x != null);
}

/** Transforma un registro legacy de evolución-clínica al modelo Resultado. */
export function evolucionAResultado(
  ev: EvolucionApiItem,
  consultaId?: string | null
): ResultadoItem {
  const id =
    str(ev.id) ||
    str(ev.id_evolucion) ||
    `ev-${str(ev.fecha_hora) || Date.now()}`;
  const indicaciones = [ev.tratamiento, ev.plan, ev.observaciones]
    .map((x) => str(x))
    .filter(Boolean)
    .join('\n');
  const sintHall = [ev.sintomas, ev.hallazgos, ev.subjetivo, ev.objetivo]
    .map((x) => str(x))
    .filter(Boolean)
    .join('\n');
  const diagnostico =
    str(ev.diagnostico) || str(ev.evaluacion) || (sintHall ? sintHall.slice(0, 500) : undefined);

  return {
    id,
    consultaId: consultaId?.trim() || undefined,
    diagnostico,
    codigoCie10: undefined,
    servicioDerivado: str(ev.area_procedencia ?? ev.areaProcedencia) || undefined,
    tipoResultado: tipoResultadoDesdeAtencionLegacy(ev.tipo_atencion ?? ev.tipoAtencion),
    indicaciones: indicaciones || undefined,
    requiereSeguimiento: false,
    fechaSgteRevision: fechaSoloDia(ev.fecha_hora),
    fechaCreacion: str(ev.fecha_hora) || undefined,
    fuente: 'evolucion',
  };
}

/** Formulario UI paso 2 — alineado a CreateResultadoDto (Nest). */
export type ResultadoSeguimientoInput = {
  consultaId: string;
  diagnostico: string;
  codigoCie10: string;
  /** Nombre OMS (solo UI; no se envía a POST /resultado). */
  codigoCie10Nombre: string;
  /** UUID servicio / especialidad derivada. */
  servicioDerivadoId: string;
  /** Etiqueta para mostrar si solo hay nombre. */
  servicioDerivadoNombre: string;
  tipoResultado: TipoResultadoBackend;
  indicaciones: string;
  requiereSeguimiento: boolean;
  fechaSgteRevision: string;
};

export function resultadoSeguimientoVacio(consultaId = ''): ResultadoSeguimientoInput {
  return {
    consultaId: consultaId.trim(),
    diagnostico: '',
    codigoCie10: '',
    codigoCie10Nombre: '',
    servicioDerivadoId: '',
    servicioDerivadoNombre: '',
    tipoResultado: 'CONTROL',
    indicaciones: '',
    requiereSeguimiento: false,
    fechaSgteRevision: '',
  };
}

/** Body exacto para `POST /resultado`. */
export type ResultadoPostPayload = {
  consulta_id: string;
  diagnostico?: string | null;
  codigo_cie10?: string | null;
  servicio_derivado?: string | null;
  tipo_resultado: TipoResultadoBackend;
  indicaciones?: string | null;
  requiere_seguimiento: boolean;
  fecha_sgte_revision?: string | null;
};

export function validarResultadoSeguimientoParaBd(form: ResultadoSeguimientoInput): string | null {
  if (!form.consultaId.trim()) {
    return 'No hay consulta vinculada. Registre primero la consulta en el paso 1.';
  }
  if (!form.diagnostico.trim()) {
    return 'Indique el diagnóstico del resultado.';
  }
  if (!form.tipoResultado) {
    return 'Seleccione el tipo de resultado.';
  }
  if (form.requiereSeguimiento && !form.fechaSgteRevision.trim()) {
    return 'Si requiere seguimiento, indique la fecha de la siguiente revisión.';
  }
  return null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Nest exige UUID en `servicio_derivado`; ids numéricos del catálogo no se envían. */
export function servicioDerivadoUuidParaNest(raw: string): string | null {
  const v = raw.trim();
  return v && UUID_RE.test(v) ? v : null;
}

export function buildResultadoPostPayload(
  form: ResultadoSeguimientoInput,
  opts?: { cie10DesdeConsulta?: string | null }
): ResultadoPostPayload {
  const servicio = servicioDerivadoUuidParaNest(form.servicioDerivadoId);
  const cie10 =
    form.codigoCie10.trim() || String(opts?.cie10DesdeConsulta ?? '').trim() || null;
  return {
    consulta_id: form.consultaId.trim(),
    diagnostico: form.diagnostico.trim() || null,
    codigo_cie10: cie10,
    servicio_derivado: servicio,
    tipo_resultado: normalizarTipoResultado(form.tipoResultado),
    indicaciones: form.indicaciones.trim() || null,
    requiere_seguimiento: !!form.requiereSeguimiento,
    fecha_sgte_revision: form.fechaSgteRevision.trim() || null,
  };
}

export function resultadoItemAFormulario(
  item: ResultadoItem,
  consultaIdFallback = ''
): ResultadoSeguimientoInput {
  const serv = item.servicioDerivado ?? '';
  const esUuid = /^[0-9a-f-]{36}$/i.test(serv);
  return {
    consultaId: item.consultaId?.trim() || consultaIdFallback,
    diagnostico: item.diagnostico ?? '',
    codigoCie10: item.codigoCie10 ?? '',
    codigoCie10Nombre: '',
    servicioDerivadoId: esUuid ? serv : '',
    servicioDerivadoNombre: esUuid ? '' : serv,
    tipoResultado: item.tipoResultado ?? 'CONTROL',
    indicaciones: item.indicaciones ?? '',
    requiereSeguimiento: !!item.requiereSeguimiento,
    fechaSgteRevision: item.fechaSgteRevision ?? '',
  };
}

export function etiquetaResultadoEnLista(r: ResultadoItem, index: number): string {
  const n = index + 1;
  const fecha = r.fechaCreacion || r.fechaSgteRevision;
  let fechaTxt = '';
  if (fecha) {
    const d = new Date(fecha);
    if (!Number.isNaN(d.getTime())) {
      fechaTxt = d.toLocaleDateString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    }
  }
  const tipo = etiquetaTipoResultado(r.tipoResultado);
  const base = `Resultado ${n}${tipo !== '—' ? ` · ${tipo}` : ''}`;
  return fechaTxt ? `${base} · ${fechaTxt}` : base;
}
