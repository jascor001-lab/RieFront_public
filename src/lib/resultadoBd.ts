/**
 * Resultado clínico vinculado a una Consulta — contrato Nest `POST/GET /resultado`.
 */

import type { EvolucionApiItem } from '@/lib/evolucionBd';
import {
  prescripcionMedicamentoVacia,
  type ViaMedicamento,
} from '@/lib/medicamentoPrescripcion';
import {
  parsearServicioClinicoDesdeIndicaciones,
  serializarServicioClinicoEnIndicaciones,
  servicioClinicoVacio,
  uuidServicioDerivadoParaNest,
  type PrescripcionMedicamentoLinea,
  type TipoServicioClinico,
} from '@/lib/servicioClinicoResultado';
import { formatearFechaDdMmYyyy, normalizarFechaIso } from '@/lib/fechaPeru';
import { isRichTextEmpty, richTextToPlain } from '@/lib/richText';

export type TipoResultadoBackend = 'ALTA' | 'CONTROL' | 'DERIVACION';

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
];

const ETIQUETA_TIPO_RESULTADO_LEGACY: Record<string, string> = {
  EMERGENCIA: 'Control',
  INTERCONSULTA: 'Derivación',
  OTRO: 'Control',
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function etiquetaTipoResultado(tipo: string | undefined): string {
  const v = str(tipo).toUpperCase();
  if (!v) return '—';
  const hit = OPCIONES_TIPO_RESULTADO.find((o) => o.value === v);
  if (hit) return hit.label;
  return ETIQUETA_TIPO_RESULTADO_LEGACY[v] ?? tipo ?? '—';
}

export function normalizarTipoResultado(raw: unknown): TipoResultadoBackend {
  const v = str(raw).toUpperCase().replace(/\s+/g, '_');
  const hit = OPCIONES_TIPO_RESULTADO.find((o) => o.value === v);
  if (hit) return hit.value;
  if (v.includes('DERIV') || v.includes('INTER')) return 'DERIVACION';
  if (v.includes('EMERG') || v.includes('CONTROL') || v === 'OTRO') return 'CONTROL';
  if (v === 'EMERGENCIA') return 'CONTROL';
  if (v.includes('ALTA')) return 'ALTA';
  return 'CONTROL';
}

/** Mapea tipo de atención legacy (evolución) → enum Resultado. */
export function tipoResultadoDesdeAtencionLegacy(atencion: string | undefined): TipoResultadoBackend {
  const a = str(atencion).toLowerCase();
  if (!a) return 'CONTROL';
  if (a.includes('emerg')) return 'CONTROL';
  if (a.includes('deriv') || a.includes('inter')) return 'DERIVACION';
  if (a.includes('alta')) return 'ALTA';
  return 'CONTROL';
}

function fechaSoloDia(raw: string | undefined): string | undefined {
  const iso = normalizarFechaIso(str(raw));
  return iso || undefined;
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
  /** Tipo de especialidad de la atención (fuera de servicio derivado). */
  tipoEspecialidadId: string;
  tipoEspecialidadNombre: string;
  /** @deprecated Legacy — usar tipoEspecialidadId */
  servicioDerivadoId: string;
  /** @deprecated Legacy */
  servicioDerivadoNombre: string;
  /** Tipo dentro del bloque «Servicio derivado». */
  tipoServicioClinico: TipoServicioClinico | '';
  interconsultaEspecialidadId: string;
  interconsultaEspecialidadNombre: string;
  interconsultaMotivo: string;
  interconsultaFechaCita: string;
  medicamentosLista: PrescripcionMedicamentoLinea[];
  /** Pilar RECETA */
  recetaFechaEmision: string;
  recetaFechaVencimiento: string;
  recetaEstado: string;
  recetaObservaciones: string;
  cirugiaFecha: string;
  cirugiaEspecialidadId: string;
  cirugiaEspecialidadNombre: string;
  cirugiaMedicoId: string;
  cirugiaMedicoNombre: string;
  /** Pilar CIRUGÍA */
  cirugiaDuracionMinEst: string;
  cirugiaTipoCirugia: string;
  cirugiaPrecioBase: string;
  cirugiaPrecioAnestesia: string;
  cirugiaPrecioSala: string;
  cirugiaAnestesia: string;
  cirugiaEstado: string;
  cirugiaNotas: string;
  /** Pilar TERAPIA */
  terapiaTipo: string;
  terapiaSesiones: string;
  terapiaFrecuenciaSemanas: string;
  terapiaTerapeutaId: string;
  terapiaTerapeutaNombre: string;
  terapiaPrecioBase: string;
  terapiaPrecioMateriales: string;
  terapiaPrecioTotalEstablecido: string;
  terapiaEstado: string;
  terapiaNotas: string;
  terapiaHoraInicio: string;
  terapiaHoraFin: string;
  terapiaDiaInicio: string;
  terapiaDiaFin: string;
  /** JSON: [{ diaSemana, horaInicio, horaFin }] */
  terapiaHorarioDias: string;
  /** @deprecated — migrado a terapiaHoraInicio/Fin y terapiaDiaInicio/Fin */
  terapiaHoras: string;
  terapiaDias: string;
  altaPacienteApto: boolean;
  altaComentarios: string;
  /** @deprecated — usar altaComentarios */
  altaControlPlan: string;
  /** Legacy: primer medicamento (compatibilidad). */
  medicamentoId: string;
  medicamentoNombre: string;
  medicamentoDosis: string;
  medicamentoFrecuenciaHoras: string;
  medicamentoVia: ViaMedicamento | '';
  medicamentoFechaInicio: string;
  medicamentoFechaFin: string;
  medicamentoObservaciones: string;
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
    tipoEspecialidadId: '',
    tipoEspecialidadNombre: '',
    servicioDerivadoId: '',
    servicioDerivadoNombre: '',
    ...servicioClinicoVacio(),
    terapiaHoras: '',
    terapiaDias: '',
    altaControlPlan: '',
    ...prescripcionMedicamentoVacia(),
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
  if (isRichTextEmpty(form.diagnostico)) {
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

/** Arma el body Nest desde el JSON que envía el cliente (ya serializado o en camelCase). */
export function payloadResultadoDesdeRecord(record: Record<string, unknown>): ResultadoPostPayload {
  const consultaId = str(record.consulta_id ?? record.consultaId);
  const tienePayloadNest =
    !!(record.consulta_id ?? record.consultaId) &&
    !!(record.tipo_resultado ?? record.tipoResultado);

  if (tienePayloadNest && !record.tipoServicioClinico && !record.medicamentosLista) {
    const servicioRaw = record.servicio_derivado ?? record.servicioDerivado;
    return {
      consulta_id: consultaId,
      diagnostico: str(record.diagnostico) || null,
      codigo_cie10: str(record.codigo_cie10 ?? record.codigoCie10) || null,
      servicio_derivado:
        servicioRaw === null || servicioRaw === undefined
          ? null
          : servicioDerivadoUuidParaNest(str(servicioRaw)),
      tipo_resultado: normalizarTipoResultado(record.tipo_resultado ?? record.tipoResultado),
      indicaciones: str(record.indicaciones) || null,
      requiere_seguimiento: Boolean(record.requiere_seguimiento ?? record.requiereSeguimiento),
      fecha_sgte_revision: str(record.fecha_sgte_revision ?? record.fechaSgteRevision) || null,
    };
  }

  const indicacionesRaw = str(record.indicaciones);
  const parsed = parsearServicioClinicoDesdeIndicaciones(indicacionesRaw);
  const base = resultadoSeguimientoVacio(consultaId);
  const form: ResultadoSeguimientoInput = {
    ...base,
    ...parsed,
    consultaId,
    diagnostico: str(record.diagnostico) || '',
    codigoCie10: str(record.codigo_cie10 ?? record.codigoCie10),
    codigoCie10Nombre: str(record.codigo_cie10_nombre ?? record.codigoCie10Nombre),
    servicioDerivadoId: str(record.servicio_derivado ?? record.servicioDerivadoId ?? record.servicioDerivado),
    tipoResultado: normalizarTipoResultado(record.tipo_resultado ?? record.tipoResultado),
    indicaciones: parsed.indicaciones ?? indicacionesRaw,
    requiereSeguimiento: Boolean(record.requiere_seguimiento ?? record.requiereSeguimiento),
    fechaSgteRevision: str(record.fecha_sgte_revision ?? record.fechaSgteRevision),
  };
  return buildResultadoPostPayload(form);
}

export function buildResultadoPostPayload(
  form: ResultadoSeguimientoInput,
  opts?: { cie10DesdeConsulta?: string | null }
): ResultadoPostPayload {
  const servicio =
    uuidServicioDerivadoParaNest(form) ??
    servicioDerivadoUuidParaNest(form.servicioDerivadoId);
  const cie10 =
    form.codigoCie10.trim() || String(opts?.cie10DesdeConsulta ?? '').trim() || null;
  return {
    consulta_id: form.consultaId.trim(),
    diagnostico: richTextToPlain(form.diagnostico).trim() || null,
    codigo_cie10: cie10,
    servicio_derivado: servicio,
    tipo_resultado: normalizarTipoResultado(form.tipoResultado),
    indicaciones: serializarServicioClinicoEnIndicaciones(form),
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
  const indicRaw = item.indicaciones ?? '';
  const parsed = parsearServicioClinicoDesdeIndicaciones(indicRaw);
  const tipoServ = parsed.tipoServicioClinico ?? '';
  const tipoEspecialidadId =
    parsed.tipoEspecialidadId?.trim() ||
    (esUuid ? serv : '');
  const tipoEspecialidadNombre =
    parsed.tipoEspecialidadNombre?.trim() || (!esUuid ? serv : '');
  return {
    consultaId: item.consultaId?.trim() || consultaIdFallback,
    diagnostico: item.diagnostico ?? '',
    codigoCie10: item.codigoCie10 ?? '',
    codigoCie10Nombre: '',
    servicioDerivadoId: '',
    servicioDerivadoNombre: '',
    ...servicioClinicoVacio(),
    terapiaHoras: '',
    terapiaDias: '',
    altaControlPlan: parsed.altaComentarios ?? '',
    ...prescripcionMedicamentoVacia(),
    ...parsed,
    tipoEspecialidadId,
    tipoEspecialidadNombre,
    interconsultaEspecialidadId: parsed.interconsultaEspecialidadId ?? '',
    interconsultaEspecialidadNombre: parsed.interconsultaEspecialidadNombre ?? '',
    interconsultaMotivo: parsed.interconsultaMotivo ?? '',
    interconsultaFechaCita: parsed.interconsultaFechaCita ?? '',
    tipoResultado: normalizarTipoResultado(item.tipoResultado),
    indicaciones: parsed.indicaciones ?? indicRaw,
    requiereSeguimiento: !!item.requiereSeguimiento,
    fechaSgteRevision: item.fechaSgteRevision ?? '',
  };
}

/** Texto legible para panel y PDF de un resultado. */
export function textoResultadoParaPdf(r: ResultadoItem): string {
  const lineas = [
    `Tipo: ${etiquetaTipoResultado(r.tipoResultado)}`,
    r.diagnostico?.trim() ? `Diagnóstico: ${r.diagnostico.trim()}` : '',
    r.codigoCie10?.trim() ? `CIE-11: ${r.codigoCie10.trim()}` : '',
    r.servicioDerivado?.trim() ? `Especialidad / servicio: ${r.servicioDerivado.trim()}` : '',
    r.requiereSeguimiento != null
      ? `Seguimiento: ${r.requiereSeguimiento ? 'Requiere seguimiento' : 'Sin seguimiento programado'}`
      : '',
    r.fechaSgteRevision?.trim() ? `Próxima revisión: ${r.fechaSgteRevision.trim()}` : '',
    r.fechaCreacion?.trim() ? `Registrado: ${r.fechaCreacion.trim()}` : '',
    r.indicaciones?.trim() ? `Detalle:\n${r.indicaciones.trim()}` : '',
  ].filter(Boolean);
  return lineas.join('\n\n');
}

export function etiquetaResultadoEnLista(r: ResultadoItem, index: number): string {
  const n = index + 1;
  const fecha = r.fechaCreacion || r.fechaSgteRevision;
  let fechaTxt = '';
  if (fecha) {
    const d = new Date(fecha);
    if (!Number.isNaN(d.getTime())) {
      fechaTxt = formatearFechaDdMmYyyy(d.toISOString());
    }
  }
  const tipo = etiquetaTipoResultado(r.tipoResultado);
  const base = `Resultado ${n}${tipo !== '—' ? ` · ${tipo}` : ''}`;
  return fechaTxt ? `${base} · ${fechaTxt}` : base;
}
