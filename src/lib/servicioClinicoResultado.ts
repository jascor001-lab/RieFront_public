/**
 * Tipo de servicio clínico en el resultado (paso 2).
 * Se serializa en `indicaciones` del POST /resultado para no depender de campos extra en Nest.
 */

import {
  prescripcionMedicamentoVacia,
  validarPrescripcionMedicamento,
  type CamposPrescripcionMedicamento,
} from '@/lib/medicamentoPrescripcion';
import { normalizarHorarioDias, parseHorarioDiasJson } from '@/lib/planHorarioAtencion';
import type { ResultadoSeguimientoInput, TipoResultadoBackend } from '@/lib/resultadoBd';

export type TipoServicioClinico =
  | 'TRATAMIENTO_MEDICO'
  | 'PROCEDIMIENTO_CIRUGIA'
  | 'TERAPIA_APOYO'
  | 'ALTA';

/** @deprecated Solo lectura de registros antiguos */
export type TipoServicioClinicoLegacy = 'TERAPIA_APOYO' | 'ALTA_CONTROL';

export const OPCION_SERVICIO_ALTA = {
  value: 'ALTA' as const,
  label: 'Egreso del programa',
  hint: 'Confirmación de egreso o cierre del plan terapéutico.',
};

/** Pilares visibles en UI terapéutica (cirugía solo lectura de registros antiguos). */
export const PILARES_SERVICIO_DERIVADO = [
  {
    value: 'TERAPIA_APOYO' as const,
    label: 'Plan de terapia',
    hint: 'Programa MoliTerapias: tipo de sesión, frecuencia, terapeuta y objetivos.',
    color: 'teal',
  },
  {
    value: 'TRATAMIENTO_MEDICO' as const,
    label: 'Medicación',
    hint: 'Indicaciones farmacológicas complementarias (si aplica).',
    color: 'blue',
  },
];

/** Registros legacy con cirugía (no se ofrece en formularios nuevos). */
export const PILLAR_CIRUGIA_LEGACY = {
  value: 'PROCEDIMIENTO_CIRUGIA' as const,
  label: 'Cirugía (histórico)',
  hint: 'Solo lectura de registros anteriores.',
  color: 'violet',
} as const;

export const OPCIONES_SERVICIO_SIN_ALTA: {
  value: TipoServicioClinico;
  label: string;
  hint?: string;
}[] = PILARES_SERVICIO_DERIVADO.map(({ value, label, hint }) => ({ value, label, hint }));

export const OPCIONES_TERAPIA_TIPO = [
  { value: 'virtual', label: 'Virtual' },
  { value: 'presencial', label: 'Presencial' },
] as const;

export type TerapiaTipo = (typeof OPCIONES_TERAPIA_TIPO)[number]['value'];

export const OPCIONES_ANESTESIA_CIRUGIA = [
  { value: 'local', label: 'Local' },
  { value: 'regional', label: 'Regional' },
  { value: 'general', label: 'General' },
] as const;

export type AnestesiaCirugia = (typeof OPCIONES_ANESTESIA_CIRUGIA)[number]['value'];

export const OPCIONES_ESTADO_SERVICIO_DERIVADO = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'programada', label: 'Programada' },
  { value: 'activa', label: 'Activa' },
  { value: 'completada', label: 'Completada' },
  { value: 'cancelada', label: 'Cancelada' },
] as const;

export type EstadoServicioDerivado = (typeof OPCIONES_ESTADO_SERVICIO_DERIVADO)[number]['value'];

/** Todas las opciones (referencia; en UI se filtran por tipo de resultado). */
export const OPCIONES_TIPO_SERVICIO_CLINICO = [
  ...OPCIONES_SERVICIO_SIN_ALTA,
  {
    value: PILLAR_CIRUGIA_LEGACY.value,
    label: PILLAR_CIRUGIA_LEGACY.label,
    hint: PILLAR_CIRUGIA_LEGACY.hint,
  },
  OPCION_SERVICIO_ALTA,
];

export function esServicioDerivadoAltaAutomatico(tipoResultado: TipoResultadoBackend): boolean {
  return tipoResultado === 'ALTA';
}

/** Opciones del combo servicio derivado según tipo de resultado (sin Alta salvo que el resultado sea Alta). */
export function opcionesServicioDerivadoPorTipoResultado(tipoResultado: TipoResultadoBackend): {
  value: TipoServicioClinico;
  label: string;
  hint?: string;
}[] {
  if (tipoResultado === 'ALTA') return [];
  return [...OPCIONES_SERVICIO_SIN_ALTA];
}

export function patchAlCambiarTipoResultado(
  tipoResultado: TipoResultadoBackend,
  servicioActual: TipoServicioClinico | ''
): Partial<ResultadoSeguimientoInput> {
  const vacio = servicioClinicoVacio();
  if (tipoResultado === 'ALTA') {
    return { ...vacio, tipoServicioClinico: 'ALTA' };
  }
  const permitidas = new Set(
    opcionesServicioDerivadoPorTipoResultado(tipoResultado).map((o) => o.value)
  );
  if (servicioActual === 'PROCEDIMIENTO_CIRUGIA' && permitidas.has(servicioActual)) {
    return { tipoServicioClinico: servicioActual };
  }
  if (servicioActual === 'TRATAMIENTO_MEDICO' && permitidas.has(servicioActual)) {
    return { tipoServicioClinico: servicioActual };
  }
  return {
    ...vacio,
    tipoServicioClinico: 'TERAPIA_APOYO',
    terapiaTipo: 'presencial',
  };
}

export type PrescripcionMedicamentoLinea = CamposPrescripcionMedicamento & {
  /** Clave estable en la lista UI. */
  lineaId: string;
};

const PREFIJO_TIPO = '__SERVICIO_CLINICO__=';
const PREFIJO_TIPO_ESP = '__TIPO_ESPECIALIDAD__=';
const PREFIJO_MEDS = '__MEDICAMENTOS__=';
const PREFIJO_RECETA = '__RECETA__=';
const PREFIJO_CIRUGIA = '__CIRUGIA__=';
const PREFIJO_TERAPIA = '__TERAPIA__=';
const PREFIJO_ALTA = '__ALTA_CONTROL__=';
const PREFIJO_INTERCONSULTA = '__INTERCONSULTA__=';

export function nuevaLineaMedicamento(): PrescripcionMedicamentoLinea {
  const lineaId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `med-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  return {
    lineaId,
    ...prescripcionMedicamentoVacia(),
  };
}

export function servicioClinicoVacio(): Pick<
  ResultadoSeguimientoInput,
  | 'tipoServicioClinico'
  | 'medicamentosLista'
  | 'recetaFechaEmision'
  | 'recetaFechaVencimiento'
  | 'recetaEstado'
  | 'recetaObservaciones'
  | 'cirugiaFecha'
  | 'cirugiaEspecialidadId'
  | 'cirugiaEspecialidadNombre'
  | 'cirugiaMedicoId'
  | 'cirugiaMedicoNombre'
  | 'cirugiaDuracionMinEst'
  | 'cirugiaTipoCirugia'
  | 'cirugiaPrecioBase'
  | 'cirugiaPrecioAnestesia'
  | 'cirugiaPrecioSala'
  | 'cirugiaAnestesia'
  | 'cirugiaEstado'
  | 'cirugiaNotas'
  | 'terapiaTipo'
  | 'terapiaSesiones'
  | 'terapiaFrecuenciaSemanas'
  | 'terapiaTerapeutaId'
  | 'terapiaTerapeutaNombre'
  | 'terapiaPrecioBase'
  | 'terapiaPrecioMateriales'
  | 'terapiaPrecioTotalEstablecido'
  | 'terapiaEstado'
  | 'terapiaNotas'
  | 'terapiaHoraInicio'
  | 'terapiaHoraFin'
  | 'terapiaDiaInicio'
  | 'terapiaDiaFin'
  | 'terapiaHorarioDias'
  | 'altaPacienteApto'
  | 'altaComentarios'
  | 'interconsultaEspecialidadId'
  | 'interconsultaEspecialidadNombre'
  | 'interconsultaMotivo'
  | 'interconsultaFechaCita'
> {
  return {
    tipoServicioClinico: '',
    medicamentosLista: [],
    recetaFechaEmision: '',
    recetaFechaVencimiento: '',
    recetaEstado: 'activa',
    recetaObservaciones: '',
    cirugiaFecha: '',
    cirugiaEspecialidadId: '',
    cirugiaEspecialidadNombre: '',
    cirugiaMedicoId: '',
    cirugiaMedicoNombre: '',
    cirugiaDuracionMinEst: '',
    cirugiaTipoCirugia: '',
    cirugiaPrecioBase: '',
    cirugiaPrecioAnestesia: '',
    cirugiaPrecioSala: '',
    cirugiaAnestesia: 'local',
    cirugiaEstado: 'programada',
    cirugiaNotas: '',
    terapiaTipo: 'presencial',
    terapiaSesiones: '',
    terapiaFrecuenciaSemanas: '',
    terapiaTerapeutaId: '',
    terapiaTerapeutaNombre: '',
    terapiaPrecioBase: '',
    terapiaPrecioMateriales: '',
    terapiaPrecioTotalEstablecido: '',
    terapiaEstado: 'programada',
    terapiaNotas: '',
    terapiaHoraInicio: '',
    terapiaHoraFin: '',
    terapiaDiaInicio: '',
    terapiaDiaFin: '',
    terapiaHorarioDias: '',
    altaPacienteApto: false,
    altaComentarios: '',
    interconsultaEspecialidadId: '',
    interconsultaEspecialidadNombre: '',
    interconsultaMotivo: '',
    interconsultaFechaCita: '',
  };
}

export function etiquetaTipoServicioClinico(tipo: string | undefined): string {
  const v = String(tipo ?? '').trim() as TipoServicioClinico;
  return OPCIONES_TIPO_SERVICIO_CLINICO.find((o) => o.value === v)?.label ?? '—';
}

function normalizarTipo(raw: string): TipoServicioClinico | '' {
  const v = raw.trim().toUpperCase();
  if (v === 'ALTA_CONTROL') return 'ALTA';
  if (v === 'INTERCONSULTA') return '';
  const todas: TipoServicioClinico[] = [
    'TRATAMIENTO_MEDICO',
    'PROCEDIMIENTO_CIRUGIA',
    'TERAPIA_APOYO',
    'ALTA',
  ];
  if (todas.includes(v as TipoServicioClinico)) {
    return v as TipoServicioClinico;
  }
  return '';
}

function stripBloquesServicioClinico(texto: string): string {
  return texto
    .split('\n')
    .filter(
      (line) =>
        !line.trim().startsWith(PREFIJO_TIPO) &&
        !line.trim().startsWith(PREFIJO_MEDS) &&
        !line.trim().startsWith(PREFIJO_RECETA) &&
        !line.trim().startsWith(PREFIJO_CIRUGIA) &&
        !line.trim().startsWith(PREFIJO_TERAPIA) &&
        !line.trim().startsWith(PREFIJO_ALTA) &&
        !line.trim().startsWith(PREFIJO_INTERCONSULTA) &&
        !line.trim().startsWith(PREFIJO_TIPO_ESP)
    )
    .join('\n')
    .trim();
}

function parseMedicamentosJson(json: string): PrescripcionMedicamentoLinea[] {
  try {
    const arr = JSON.parse(json) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((x) => x && typeof x === 'object')
      .map((raw, i) => {
        const o = raw as Record<string, unknown>;
        return {
          lineaId: String(o.lineaId ?? `med-${i}`),
          medicamentoId: String(o.medicamentoId ?? o.medicamento_id ?? '').trim(),
          medicamentoNombre: String(o.medicamentoNombre ?? o.nombre ?? '').trim(),
          medicamentoDosis: String(o.medicamentoDosis ?? o.dosis ?? '').trim(),
          medicamentoFrecuenciaHoras: String(
            o.medicamentoFrecuenciaHoras ?? o.frecuenciaHoras ?? ''
          ).trim(),
          medicamentoVia: (String(o.medicamentoVia ?? o.via ?? 'ORAL').trim() ||
            'ORAL') as PrescripcionMedicamentoLinea['medicamentoVia'],
          medicamentoFechaInicio: String(o.medicamentoFechaInicio ?? o.fecha_inicio ?? '').trim(),
          medicamentoFechaFin: String(o.medicamentoFechaFin ?? o.fecha_fin ?? '').trim(),
          medicamentoObservaciones: String(
            o.medicamentoObservaciones ?? o.observaciones ?? ''
          ).trim(),
          medicamentoDuracionDias: String(o.medicamentoDuracionDias ?? o.duracion_dias ?? o.duracionDias ?? '').trim(),
          medicamentoCantidad: String(o.medicamentoCantidad ?? o.cantidad ?? '').trim(),
        };
      })
      .filter((m) => m.medicamentoId || m.medicamentoNombre);
  } catch {
    return [];
  }
}

export function parsearServicioClinicoDesdeIndicaciones(indicaciones: string): Partial<
  Pick<
    ResultadoSeguimientoInput,
    | 'tipoServicioClinico'
    | 'tipoEspecialidadId'
    | 'tipoEspecialidadNombre'
    | 'medicamentosLista'
    | 'cirugiaFecha'
    | 'cirugiaEspecialidadId'
    | 'cirugiaEspecialidadNombre'
    | 'cirugiaMedicoId'
    | 'cirugiaMedicoNombre'
    | 'cirugiaTipoCirugia'
    | 'cirugiaPrecioBase'
    | 'cirugiaPrecioAnestesia'
    | 'cirugiaPrecioSala'
    | 'recetaFechaEmision'
    | 'recetaFechaVencimiento'
    | 'recetaEstado'
    | 'recetaObservaciones'
    | 'terapiaTipo'
    | 'terapiaSesiones'
    | 'terapiaFrecuenciaSemanas'
    | 'terapiaTerapeutaId'
    | 'terapiaTerapeutaNombre'
    | 'terapiaPrecioBase'
    | 'terapiaPrecioMateriales'
    | 'terapiaPrecioTotalEstablecido'
    | 'terapiaEstado'
    | 'terapiaNotas'
    | 'terapiaHoraInicio'
    | 'terapiaHoraFin'
    | 'terapiaDiaInicio'
    | 'terapiaDiaFin'
    | 'terapiaHorarioDias'
    | 'cirugiaDuracionMinEst'
    | 'cirugiaAnestesia'
    | 'cirugiaEstado'
    | 'cirugiaNotas'
    | 'altaPacienteApto'
    | 'altaComentarios'
    | 'interconsultaEspecialidadId'
    | 'interconsultaEspecialidadNombre'
    | 'interconsultaMotivo'
    | 'interconsultaFechaCita'
    | 'indicaciones'
  >
> {
  const lines = String(indicaciones ?? '').split('\n');
  let tipoServicioClinico: TipoServicioClinico | '' = '';
  let tipoEspecialidadId = '';
  let tipoEspecialidadNombre = '';
  let medicamentosLista: PrescripcionMedicamentoLinea[] = [];
  let cirugiaFecha = '';
  let cirugiaEspecialidadId = '';
  let cirugiaEspecialidadNombre = '';
  let cirugiaMedicoId = '';
  let cirugiaMedicoNombre = '';
  let cirugiaTipoCirugia = '';
  let cirugiaPrecioBase = '';
  let cirugiaPrecioAnestesia = '';
  let cirugiaPrecioSala = '';
  let recetaFechaEmision = '';
  let recetaFechaVencimiento = '';
  let recetaEstado = 'activa';
  let recetaObservaciones = '';
  let terapiaTipo: TerapiaTipo = 'presencial';
  let terapiaSesiones = '';
  let terapiaFrecuenciaSemanas = '';
  let terapiaTerapeutaId = '';
  let terapiaTerapeutaNombre = '';
  let terapiaPrecioBase = '';
  let terapiaPrecioMateriales = '';
  let terapiaPrecioTotalEstablecido = '';
  let terapiaEstado: EstadoServicioDerivado = 'programada';
  let terapiaNotas = '';
  let terapiaHoraInicio = '';
  let terapiaHoraFin = '';
  let terapiaDiaInicio = '';
  let terapiaDiaFin = '';
  let terapiaHorarioDias = '';
  let cirugiaDuracionMinEst = '';
  let cirugiaAnestesia: AnestesiaCirugia = 'local';
  let cirugiaEstado: EstadoServicioDerivado = 'programada';
  let cirugiaNotas = '';
  let altaPacienteApto = false;
  let altaComentarios = '';
  let interconsultaEspecialidadId = '';
  let interconsultaEspecialidadNombre = '';
  let interconsultaMotivo = '';
  let interconsultaFechaCita = '';

  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith(PREFIJO_TIPO)) {
      tipoServicioClinico = normalizarTipo(t.slice(PREFIJO_TIPO.length));
      continue;
    }
    if (t.startsWith(PREFIJO_RECETA)) {
      try {
        const o = JSON.parse(t.slice(PREFIJO_RECETA.length)) as Record<string, unknown>;
        recetaFechaEmision = String(o.fechaEmision ?? o.fecha_emision ?? '').trim();
        recetaFechaVencimiento = String(o.fechaVencimiento ?? o.fecha_vencimiento ?? '').trim();
        recetaEstado = String(o.estado ?? 'activa').trim() as EstadoServicioDerivado;
        recetaObservaciones = String(o.observaciones ?? '').trim();
        const items = o.items ?? o.medicamentos;
        if (Array.isArray(items)) {
          medicamentosLista = parseMedicamentosJson(JSON.stringify(items));
        }
      } catch {
        /* ignore */
      }
      continue;
    }
    if (t.startsWith(PREFIJO_MEDS)) {
      medicamentosLista = parseMedicamentosJson(t.slice(PREFIJO_MEDS.length));
      continue;
    }
    if (t.startsWith(PREFIJO_CIRUGIA)) {
      try {
        const o = JSON.parse(t.slice(PREFIJO_CIRUGIA.length)) as Record<string, unknown>;
        cirugiaFecha = String(o.fecha ?? o.fechaCirugia ?? o.fecha_programada ?? '').trim();
        cirugiaEspecialidadId = String(o.especialidadId ?? o.especialidad_id ?? '').trim();
        cirugiaEspecialidadNombre = String(o.especialidadNombre ?? o.nombre ?? '').trim();
        cirugiaMedicoId = String(o.medicoId ?? o.medico_id ?? o.cirujanoId ?? o.cirujano_id ?? '').trim();
        cirugiaMedicoNombre = String(o.medicoNombre ?? o.medico_nombre ?? o.cirujanoNombre ?? '').trim();
        cirugiaDuracionMinEst = String(o.duracionMinEst ?? o.duracion_min_est ?? '').trim();
        cirugiaTipoCirugia = String(o.tipoCirugia ?? o.tipo_cirugia ?? '').trim();
        cirugiaPrecioBase = String(o.precioBase ?? o.precio_base ?? '').trim();
        cirugiaPrecioAnestesia = String(o.precioAnestesia ?? o.precio_anestesia ?? '').trim();
        cirugiaPrecioSala = String(o.precioSala ?? o.precio_sala ?? '').trim();
        const anest = String(o.anestesia ?? 'local').trim().toLowerCase();
        if (anest === 'local' || anest === 'regional' || anest === 'general') {
          cirugiaAnestesia = anest;
        }
        cirugiaEstado = String(o.estado ?? 'programada').trim() as EstadoServicioDerivado;
        cirugiaNotas = String(o.notas ?? '').trim();
      } catch {
        /* ignore */
      }
      continue;
    }
    if (t.startsWith(PREFIJO_TERAPIA)) {
      try {
        const o = JSON.parse(t.slice(PREFIJO_TERAPIA.length)) as Record<string, unknown>;
        const tt = String(o.tipo ?? 'presencial').trim().toLowerCase();
        if (tt === 'virtual' || tt === 'presencial') terapiaTipo = tt;
        else if (tt === 'individual' || tt === 'grupal' || tt === 'familiar') terapiaTipo = 'presencial';
        terapiaSesiones = String(o.sesiones ?? o.numero_sesiones ?? '').trim();
        terapiaFrecuenciaSemanas = String(o.frecuenciaSemanas ?? o.frecuencia_semanas ?? '').trim();
        terapiaTerapeutaId = String(o.terapeutaId ?? o.terapeuta_id ?? '').trim();
        terapiaTerapeutaNombre = String(o.terapeutaNombre ?? o.terapeuta_nombre ?? '').trim();
        terapiaPrecioBase = String(o.precioBase ?? o.precio_base ?? '').trim();
        terapiaPrecioMateriales = String(o.precioMateriales ?? o.precio_materiales ?? '').trim();
        terapiaPrecioTotalEstablecido = String(
          o.precioTotalEstablecido ?? o.precio_total_establecido ?? ''
        ).trim();
        terapiaEstado = String(o.estado ?? 'programada').trim() as EstadoServicioDerivado;
        terapiaNotas = String(o.notas ?? '').trim();
        terapiaHoraInicio = String(o.horaInicio ?? o.hora_inicio ?? '').trim();
        terapiaHoraFin = String(o.horaFin ?? o.hora_fin ?? '').trim();
        terapiaDiaInicio = String(o.diaInicio ?? o.dia_inicio ?? '').trim();
        terapiaDiaFin = String(o.diaFin ?? o.dia_fin ?? '').trim();
        const hd = o.horarioDias ?? o.horario_dias;
        if (hd != null) {
          terapiaHorarioDias =
            typeof hd === 'string' ? hd.trim() : JSON.stringify(hd);
        }
      } catch {
        /* ignore */
      }
      continue;
    }
    if (t.startsWith(PREFIJO_ALTA)) {
      try {
        const o = JSON.parse(t.slice(PREFIJO_ALTA.length)) as Record<string, unknown>;
        const apto = o.aptoAlta ?? o.pacienteApto ?? o.alta;
        altaPacienteApto =
          apto === true || apto === 1 || String(apto).toLowerCase() === 'true' || apto === '1';
        altaComentarios = String(o.comentarios ?? o.plan ?? o.notas ?? '').trim();
      } catch {
        altaComentarios = t.slice(PREFIJO_ALTA.length).trim();
      }
      continue;
    }
    if (t.startsWith(PREFIJO_TIPO_ESP)) {
      try {
        const o = JSON.parse(t.slice(PREFIJO_TIPO_ESP.length)) as Record<string, unknown>;
        tipoEspecialidadId = String(o.id ?? o.especialidadId ?? '').trim();
        tipoEspecialidadNombre = String(o.nombre ?? '').trim();
      } catch {
        /* ignore */
      }
      continue;
    }
    if (t.startsWith(PREFIJO_INTERCONSULTA)) {
      try {
        const o = JSON.parse(t.slice(PREFIJO_INTERCONSULTA.length)) as Record<string, unknown>;
        interconsultaEspecialidadId = String(o.especialidadId ?? o.especialidad_id ?? '').trim();
        interconsultaEspecialidadNombre = String(o.especialidadNombre ?? o.nombre ?? '').trim();
        interconsultaMotivo = String(o.motivo ?? '').trim();
        interconsultaFechaCita = String(o.fechaCita ?? o.fecha_cita ?? '').trim();
      } catch {
        /* ignore */
      }
    }
  }

  if (altaComentarios && !altaPacienteApto) {
    altaPacienteApto = true;
  }

  return {
    tipoServicioClinico,
    tipoEspecialidadId,
    tipoEspecialidadNombre,
    medicamentosLista,
    recetaFechaEmision,
    recetaFechaVencimiento,
    recetaEstado,
    recetaObservaciones,
    cirugiaFecha,
    cirugiaEspecialidadId,
    cirugiaEspecialidadNombre,
    cirugiaMedicoId,
    cirugiaMedicoNombre,
    cirugiaTipoCirugia,
    cirugiaPrecioBase,
    cirugiaPrecioAnestesia,
    cirugiaPrecioSala,
    cirugiaDuracionMinEst,
    cirugiaAnestesia,
    cirugiaEstado,
    cirugiaNotas,
    terapiaTipo,
    terapiaSesiones,
    terapiaFrecuenciaSemanas,
    terapiaTerapeutaId,
    terapiaTerapeutaNombre,
    terapiaPrecioBase,
    terapiaPrecioMateriales,
    terapiaPrecioTotalEstablecido,
    terapiaEstado,
    terapiaNotas,
    terapiaHoraInicio,
    terapiaHoraFin,
    terapiaDiaInicio,
    terapiaDiaFin,
    terapiaHorarioDias,
    altaPacienteApto,
    altaComentarios,
    interconsultaEspecialidadId,
    interconsultaEspecialidadNombre,
    interconsultaMotivo,
    interconsultaFechaCita,
    indicaciones: stripBloquesServicioClinico(indicaciones),
  };
}

function txt(v: string | undefined | null): string {
  return String(v ?? '').trim();
}

export function serializarServicioClinicoEnIndicaciones(
  form: ResultadoSeguimientoInput
): string | null {
  const bloques: string[] = [];

  const tipoEspId = txt(form.tipoEspecialidadId);
  const tipoEspNombre = txt(form.tipoEspecialidadNombre);
  if (tipoEspId || tipoEspNombre) {
    bloques.push(
      `${PREFIJO_TIPO_ESP}${JSON.stringify({
        id: tipoEspId,
        nombre: tipoEspNombre,
      })}`
    );
  }

  const tipo = form.tipoServicioClinico;
  if (!tipo) {
    const texto = txt(form.indicaciones);
    return bloques.length ? [...bloques, texto].filter(Boolean).join('\n') : texto || null;
  }

  bloques.push(`${PREFIJO_TIPO}${tipo}`);

  switch (tipo) {
    case 'TRATAMIENTO_MEDICO': {
      const meds = (form.medicamentosLista ?? []).filter((m) => txt(m.medicamentoId));
      bloques.push(
        `${PREFIJO_RECETA}${JSON.stringify({
          fechaEmision: txt(form.recetaFechaEmision),
          fechaVencimiento: txt(form.recetaFechaVencimiento),
          estado: txt(form.recetaEstado) || 'activa',
          observaciones: txt(form.recetaObservaciones),
          items: meds,
        })}`
      );
      if (meds.length) {
        bloques.push(`${PREFIJO_MEDS}${JSON.stringify(meds)}`);
      }
      break;
    }
    case 'PROCEDIMIENTO_CIRUGIA':
      bloques.push(
        `${PREFIJO_CIRUGIA}${JSON.stringify({
          fecha: txt(form.cirugiaFecha),
          fecha_programada: txt(form.cirugiaFecha),
          especialidadId: txt(form.cirugiaEspecialidadId),
          especialidadNombre: txt(form.cirugiaEspecialidadNombre),
          tipoCirugia: txt(form.cirugiaTipoCirugia),
          tipo_cirugia: txt(form.cirugiaTipoCirugia),
          medicoId: txt(form.cirugiaMedicoId),
          cirujanoId: txt(form.cirugiaMedicoId),
          medicoNombre: txt(form.cirugiaMedicoNombre),
          duracionMinEst: txt(form.cirugiaDuracionMinEst),
          precioBase: txt(form.cirugiaPrecioBase),
          precio_base: txt(form.cirugiaPrecioBase),
          precioAnestesia: txt(form.cirugiaPrecioAnestesia),
          precio_anestesia: txt(form.cirugiaPrecioAnestesia),
          precioSala: txt(form.cirugiaPrecioSala),
          precio_sala: txt(form.cirugiaPrecioSala),
          anestesia: txt(form.cirugiaAnestesia) || 'local',
          estado: txt(form.cirugiaEstado) || 'programada',
          notas: txt(form.cirugiaNotas),
        })}`
      );
      break;
    case 'TERAPIA_APOYO':
      bloques.push(
        `${PREFIJO_TERAPIA}${JSON.stringify({
          tipo: txt(form.terapiaTipo) || 'presencial',
          sesiones: txt(form.terapiaSesiones),
          numero_sesiones: txt(form.terapiaSesiones),
          frecuenciaSemanas: txt(form.terapiaFrecuenciaSemanas),
          terapeutaId: txt(form.terapiaTerapeutaId),
          terapeutaNombre: txt(form.terapiaTerapeutaNombre),
          precioBase: txt(form.terapiaPrecioBase),
          precio_base: txt(form.terapiaPrecioBase),
          precioMateriales: txt(form.terapiaPrecioMateriales),
          precio_materiales: txt(form.terapiaPrecioMateriales),
          precioTotalEstablecido: txt(form.terapiaPrecioTotalEstablecido),
          precio_total_establecido: txt(form.terapiaPrecioTotalEstablecido),
          estado: txt(form.terapiaEstado) || 'programada',
          notas: txt(form.terapiaNotas),
          horaInicio: txt(form.terapiaHoraInicio),
          horaFin: txt(form.terapiaHoraFin),
          diaInicio: txt(form.terapiaDiaInicio),
          diaFin: txt(form.terapiaDiaFin),
          horarioDias: parseHorarioDiasJson(form.terapiaHorarioDias),
        })}`
      );
      break;
    case 'ALTA':
      bloques.push(
        `${PREFIJO_ALTA}${JSON.stringify({
          aptoAlta: form.altaPacienteApto,
          comentarios: txt(form.altaComentarios),
        })}`
      );
      break;
  }

  const texto = txt(form.indicaciones);
  if (texto) bloques.push(texto);
  return bloques.join('\n') || null;
}

export function validarServicioClinicoResultado(form: ResultadoSeguimientoInput): string | null {
  const tr = form.tipoResultado;
  const tipo = form.tipoServicioClinico;

  if (tr === 'ALTA') {
    if (tipo !== 'ALTA') {
      return 'Con tipo de resultado Alta, confirme el egreso del programa.';
    }
    if (!form.altaPacienteApto) {
      return 'Confirme que el paciente está apto para alta.';
    }
    if (!form.altaComentarios.trim()) {
      return 'Indique los comentarios de alta del paciente.';
    }
    return null;
  }

  if (tipo === 'ALTA') {
    return 'El servicio Alta solo aplica cuando el tipo de resultado es Alta.';
  }

  if (!tipo) {
    return 'Complete el plan de intervención.';
  }

  const permitidas = opcionesServicioDerivadoPorTipoResultado(tr);
  if (!permitidas.some((o) => o.value === tipo) && tipo !== 'TERAPIA_APOYO') {
    return 'El plan de intervención no corresponde al tipo de resultado seleccionado.';
  }

  switch (tipo) {
    case 'TRATAMIENTO_MEDICO': {
      if (!txt(form.recetaFechaEmision)) {
        return 'Indique la fecha de emisión de la receta.';
      }
      const lista = form.medicamentosLista ?? [];
      const conMed = lista.filter((m) => txt(m.medicamentoId));
      if (conMed.length === 0) {
        return 'Agregue al menos un ítem de medicamento a la receta (RECETA_ITEM).';
      }
      for (let i = 0; i < conMed.length; i++) {
        const err = validarPrescripcionMedicamento(conMed[i]);
        if (err) return `Receta · medicamento ${i + 1}: ${err}`;
      }
      const ven = txt(form.recetaFechaVencimiento);
      const emi = txt(form.recetaFechaEmision);
      if (ven && ven < emi) {
        return 'La fecha de vencimiento de la receta no puede ser anterior a la emisión.';
      }
      return null;
    }
    case 'PROCEDIMIENTO_CIRUGIA':
      if (!txt(form.cirugiaFecha)) {
        return 'Indique la fecha programada de la cirugía.';
      }
      if (!txt(form.cirugiaEspecialidadId) && !txt(form.cirugiaEspecialidadNombre)) {
        return 'Seleccione la especialidad quirúrgica.';
      }
      if (!txt(form.cirugiaMedicoNombre)) {
        return 'Seleccione el cirujano responsable.';
      }
      if (!txt(form.cirugiaTipoCirugia)) {
        return 'Indique el tipo de cirugía.';
      }
      if (!txt(form.cirugiaAnestesia)) {
        return 'Seleccione el tipo de anestesia.';
      }
      if (!txt(form.cirugiaPrecioBase)) {
        return 'Indique el precio base de cirugía.';
      }
      if (!txt(form.cirugiaPrecioAnestesia)) {
        return 'Indique el precio de anestesia de cirugía.';
      }
      if (!txt(form.cirugiaPrecioSala)) {
        return 'Indique el precio de sala de cirugía.';
      }
      return null;
    case 'TERAPIA_APOYO': {
      if (!txt(form.terapiaTipo)) {
        return 'Seleccione la modalidad (virtual o presencial).';
      }
      if (!txt(form.terapiaSesiones)) {
        return 'Indique el número de sesiones.';
      }
      if (!txt(form.terapiaFrecuenciaSemanas)) {
        return 'Indique la frecuencia (sesiones por semana).';
      }
      if (!txt(form.terapiaTerapeutaNombre)) {
        return 'Indique el terapeuta responsable.';
      }
      if (!txt(form.terapiaPrecioBase)) {
        return 'Indique el precio base de terapia.';
      }
      if (!txt(form.terapiaPrecioMateriales)) {
        return 'Indique el precio de materiales de terapia.';
      }
      if (!txt(form.terapiaPrecioTotalEstablecido)) {
        return 'Indique el precio total establecido de terapia.';
      }
      const di = txt(form.terapiaDiaInicio);
      const df = txt(form.terapiaDiaFin);
      if (!di || !df) {
        return 'Rango del programa obligatorio: complete fecha de inicio y fin.';
      }
      if (df < di) {
        return 'La fecha de fin no puede ser anterior a la de inicio.';
      }
      const horarioDias = normalizarHorarioDias(parseHorarioDiasJson(form.terapiaHorarioDias));
      const activos = horarioDias.filter((d) => d.horaInicio && d.horaFin);
      if (activos.length > 0) {
        for (const d of activos) {
          if (d.horaInicio >= d.horaFin) {
            return 'En cada día de atención, la hora de fin debe ser posterior a la de inicio.';
          }
        }
        return null;
      }
      const hi = txt(form.terapiaHoraInicio);
      const hf = txt(form.terapiaHoraFin);
      if (!hi || !hf) {
        return 'Indique al menos un día de la semana con horario de atención.';
      }
      if (hi >= hf) {
        return 'La hora de fin debe ser posterior a la hora de inicio.';
      }
      return null;
    }
    default:
      return null;
  }
}

/** UUID para `servicio_derivado` en Nest según el tipo de servicio derivado. */
export function uuidServicioDerivadoParaNest(form: ResultadoSeguimientoInput): string | null {
  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const pick = (raw: string) => {
    const v = raw.trim();
    return v && UUID_RE.test(v) ? v : null;
  };
  switch (form.tipoServicioClinico) {
    case 'PROCEDIMIENTO_CIRUGIA':
      return pick(form.cirugiaEspecialidadId);
    default:
      return null;
  }
}

export function hintTipoServicioClinico(tipo: TipoServicioClinico | ''): string {
  if (!tipo) return '';
  const todas = [...OPCIONES_SERVICIO_SIN_ALTA, OPCION_SERVICIO_ALTA];
  return todas.find((o) => o.value === tipo)?.hint ?? '';
}

/** Migra campos legacy de un solo medicamento a la lista. */
export function medicamentosListaDesdeFormularioLegacy(
  form: ResultadoSeguimientoInput
): PrescripcionMedicamentoLinea[] {
  if (form.medicamentosLista?.length) return form.medicamentosLista;
  if (!form.medicamentoId?.trim()) return [];
  return [
    {
      lineaId: 'legacy-1',
      ...prescripcionMedicamentoVacia(),
      medicamentoId: form.medicamentoId,
      medicamentoNombre: form.medicamentoNombre,
      medicamentoDosis: form.medicamentoDosis,
      medicamentoFrecuenciaHoras: form.medicamentoFrecuenciaHoras,
      medicamentoVia: form.medicamentoVia || 'ORAL',
      medicamentoFechaInicio: form.medicamentoFechaInicio,
      medicamentoFechaFin: form.medicamentoFechaFin,
      medicamentoObservaciones: form.medicamentoObservaciones,
    },
  ];
}
