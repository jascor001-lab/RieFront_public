/**
 * Expediente terapéutico MoliRie: 5 módulos clínicos (registro oficial del centro)
 * y detalle interno por sección. Informes y consentimientos van en menú aparte.
 * Se persiste en `HistoriaClinica.expedienteJson` (JSON versionado).
 */

import type { HistoriaClinica } from '@/store/useHistoriasStore';
import type { EvolucionApiItem } from '@/lib/evolucionBd';
import { normalizarCodigoEvolucion } from '@/lib/evolucionBd';
import { etiquetaEjeTerapia } from '@/lib/catalogoEjeTerapia';
import { etiquetaModalidadSesion } from '@/lib/catalogoTablasMaestras';
import {
  formatearHorarioDiasTexto,
  normalizarHorarioDias,
  type HorarioDiaAtencion,
} from '@/lib/planHorarioAtencion';
import { richTextToPlain } from '@/lib/richText';
import {
  distritoParaExpediente,
  extraerDistritoDeDireccion,
  ubicacionDesdeFilaPaciente,
} from '@/lib/ubicacionPaciente';
import { etiquetaVinculo } from '@/lib/contactoApi';

export const EXPEDIENTE_VERSION = 1;
const PREFIJO_LEGACY = '__EXPEDIENTE_V1__=';

export type ExpedienteTerapeutico = {
  version: number;
  datosGenerales: {
    apoderadoNombre: string;
    apoderadoParentesco: string;
    distrito: string;
    celularEmergencia: string;
  };
  motivoConsulta: {
    descripcion: string;
    quienRefiere: string;
  };
  antecedentes: {
    prenatales: string;
    perinatales: string;
    postnatales: string;
  };
  desarrolloEvolutivo: {
    controlCefalico: string;
    sedestacion: string;
    gateo: string;
    marcha: string;
    lenguajeInicial: string;
    controlEsfinteres: string;
    notas: string;
  };
  areaFamiliarSocial: {
    composicionFamiliar: string;
    dinamicaFamiliar: string;
    relacionPadres: string;
    escolaridad: string;
    conducta: string;
  };
  evaluacionClinica: {
    lenguaje: string;
    cognitivo: string;
    conductual: string;
    emocional: string;
    sensorial: string;
    motor: string;
    observacion: string;
    pruebasAplicadas: string;
  };
  resultadosEvaluacion: {
    puntajes: string;
    interpretacion: string;
  };
  diagnostico: {
    principal: string;
    asociados: string;
    codigoCieDsm: string;
  };
  planIntervencion: {
    /** ID del programa guardado en Terapias y Especialidades. */
    programaTerapiaId: string;
    programaTerapiaNombre: string;
    /** ID catálogo GET `/especialidad`. */
    especialidadId: string;
    especialidadNombre: string;
    /** ID catálogo GET `/tablas-maestras/terapia/especialidad/:id`. */
    terapiaEspecificaId: string;
    terapiaEspecificaNombre: string;
    /** ID catálogo tipo de especialista (terapeuta). */
    tipoEspecialistaId: string;
    tipoEspecialistaNombre: string;
    /** Legacy: código eje (TL, TO…) — se migra a tipoEspecialistaId. */
    tipoTerapia: string;
    /** Modalidad de sesión: virtual | presencial. */
    modalidad: string;
    numSesiones: string;
    /** Sesiones por semana (ej. 2). */
    frecuenciaSemanas: string;
    fechaInicio: string;
    fechaFin: string;
    /** Días de la semana con horario (lun–dom). */
    horarioDias: HorarioDiaAtencion[];
    horaInicio: string;
    horaFin: string;
    objetivos: string;
    terapeutaId: string;
    terapeutaNombre: string;
    /** Activo / inactivo del programa (paso especialidad; inactivo aplica a todos los registros de esa especialidad). */
    estadoPrograma: string;
    /** Activo / inactivo de la terapia específica (paso terapia). */
    estadoTerapia: string;
    estado: string;
    precioBase: string;
    precioMateriales: string;
    precioTotal: string;
  };
  /** Registro por sesión (paso 10). */
  evolucionSesion: {
    fecha: string;
    actividadRealizada: string;
    respuestaPaciente: string;
    observaciones: string;
    asistioSesion: boolean;
    requiereSeguimiento: boolean;
    fechaSeguimiento: string;
  };
  informes: {
    inicial: string;
    progreso: string;
    final: string;
  };
  consentimientos: {
    informado: boolean;
    usoDatos: boolean;
    autorizacionIntervencion: boolean;
    notas: string;
  };
};

export const SECCIONES_EXPEDIENTE = [
  { key: 'datosGenerales', num: 1, label: 'Datos generales' },
  { key: 'motivoConsulta', num: 2, label: 'Motivo de consulta' },
  { key: 'antecedentes', num: 3, label: 'Antecedentes' },
  { key: 'desarrolloEvolutivo', num: 4, label: 'Desarrollo evolutivo' },
  { key: 'areaFamiliarSocial', num: 5, label: 'Área familiar y social' },
  { key: 'evaluacionClinica', num: 6, label: 'Evaluación clínica' },
  { key: 'resultadosEvaluacion', num: 7, label: 'Resultados de evaluación' },
  { key: 'diagnostico', num: 8, label: 'Diagnóstico' },
  { key: 'planIntervencion', num: 9, label: 'Plan de intervención' },
  { key: 'evolucion', num: 10, label: 'Evolución' },
  { key: 'informes', num: 11, label: 'Informes' },
  { key: 'consentimientos', num: 12, label: 'Consentimientos' },
] as const;

/** Módulos del registro de historias clínicas (estructura del centro). */
export const MODULOS_EXPEDIENTE = [
  {
    key: 'datosGenerales',
    num: 1,
    label: 'Datos generales',
    descripcion:
      'Resumen bloqueado del paciente y apoderado registrados en Pacientes (admisión).',
    secciones: ['datosGenerales'] as const,
  },
  {
    key: 'evaluacionIntegral',
    num: 2,
    label: 'Evaluación integral',
    descripcion:
      'Motivo de consulta, antecedentes, desarrollo, área familiar y evaluación clínica.',
    secciones: [
      'motivoConsulta',
      'antecedentes',
      'desarrolloEvolutivo',
      'areaFamiliarSocial',
      'evaluacionClinica',
    ] as const,
  },
  {
    key: 'diagnostico',
    num: 3,
    label: 'Diagnóstico',
    descripcion: 'Resultados de evaluación, perfil funcional y codificación CIE-11.',
    secciones: ['resultadosEvaluacion', 'diagnostico'] as const,
  },
  {
    key: 'planIntervencion',
    num: 4,
    label: 'Plan de intervención',
    descripcion:
      'Elija un programa registrado (especialidad, terapia y horarios por día) y defina los objetivos.',
    secciones: ['planIntervencion'] as const,
  },
] as const;

export type ModuloExpedienteKey = (typeof MODULOS_EXPEDIENTE)[number]['key'];

export type SeccionExpedienteKey =
  | (typeof SECCIONES_EXPEDIENTE)[number]['key']
  | 'evolucion';

export function etiquetaSeccion(key: SeccionExpedienteKey): string {
  return SECCIONES_EXPEDIENTE.find((s) => s.key === key)?.label ?? key;
}

export function seccionesDelModulo(modulo: ModuloExpedienteKey): SeccionExpedienteKey[] {
  const m = MODULOS_EXPEDIENTE.find((x) => x.key === modulo);
  return m ? ([...m.secciones] as SeccionExpedienteKey[]) : [];
}

export function textoModuloExpediente(
  modulo: ModuloExpedienteKey,
  exp: ExpedienteTerapeutico,
  h: HistoriaClinica,
  evoluciones: EvolucionApiItem[] = []
): string {
  const keys = seccionesDelModulo(modulo);
  const partes = keys
    .map((key) => {
      const cuerpo = textoSeccionExpediente(key, exp, h, evoluciones).trim();
      if (!cuerpo) return '';
      if (keys.length === 1) return cuerpo;
      return `— ${etiquetaSeccion(key)} —\n${cuerpo}`;
    })
    .filter(Boolean);
  return partes.join('\n\n');
}

export function expedienteTerapeuticoVacio(): ExpedienteTerapeutico {
  return {
    version: EXPEDIENTE_VERSION,
    datosGenerales: {
      apoderadoNombre: '',
      apoderadoParentesco: '',
      distrito: '',
      celularEmergencia: '',
    },
    motivoConsulta: { descripcion: '', quienRefiere: '' },
    antecedentes: { prenatales: '', perinatales: '', postnatales: '' },
    desarrolloEvolutivo: {
      controlCefalico: '',
      sedestacion: '',
      gateo: '',
      marcha: '',
      lenguajeInicial: '',
      controlEsfinteres: '',
      notas: '',
    },
    areaFamiliarSocial: {
      composicionFamiliar: '',
      dinamicaFamiliar: '',
      relacionPadres: '',
      escolaridad: '',
      conducta: '',
    },
    evaluacionClinica: {
      lenguaje: '',
      cognitivo: '',
      conductual: '',
      emocional: '',
      sensorial: '',
      motor: '',
      observacion: '',
      pruebasAplicadas: '',
    },
    resultadosEvaluacion: { puntajes: '', interpretacion: '' },
    diagnostico: { principal: '', asociados: '', codigoCieDsm: '' },
    planIntervencion: {
      programaTerapiaId: '',
      programaTerapiaNombre: '',
      especialidadId: '',
      especialidadNombre: '',
      terapiaEspecificaId: '',
      terapiaEspecificaNombre: '',
      tipoEspecialistaId: '',
      tipoEspecialistaNombre: '',
      tipoTerapia: '',
      modalidad: 'presencial',
      numSesiones: '',
      frecuenciaSemanas: '',
      fechaInicio: '',
      fechaFin: '',
      horarioDias: [],
      horaInicio: '',
      horaFin: '',
      objetivos: '',
      terapeutaId: '',
      terapeutaNombre: '',
      estadoPrograma: 'activo',
      estadoTerapia: 'activo',
      estado: '',
      precioBase: '',
      precioMateriales: '',
      precioTotal: '',
    },
    evolucionSesion: {
      fecha: '',
      actividadRealizada: '',
      respuestaPaciente: '',
      observaciones: '',
      asistioSesion: false,
      requiereSeguimiento: false,
      fechaSeguimiento: '',
    },
    informes: { inicial: '', progreso: '', final: '' },
    consentimientos: {
      informado: false,
      usoDatos: false,
      autorizacionIntervencion: false,
      notas: '',
    },
  };
}

function mergeRecord<T extends Record<string, unknown>>(base: T, patch: unknown): T {
  if (!patch || typeof patch !== 'object') return base;
  return { ...base, ...(patch as Partial<T>) };
}

export function parseExpedienteJson(raw: string | undefined | null): ExpedienteTerapeutico {
  const vacio = expedienteTerapeuticoVacio();
  const t = String(raw ?? '').trim();
  if (!t) return vacio;
  let json = t;
  if (t.startsWith(PREFIJO_LEGACY)) {
    json = t.slice(PREFIJO_LEGACY.length);
  }
  try {
    const o = JSON.parse(json) as Partial<ExpedienteTerapeutico>;
    return {
      version: o.version ?? EXPEDIENTE_VERSION,
      datosGenerales: (() => {
        const merged = mergeRecord(vacio.datosGenerales, o.datosGenerales);
        const raw = o.datosGenerales as Record<string, unknown> | undefined;
        if (!merged.celularEmergencia.trim() && raw) {
          const legacy = String(raw.celularEmergencia ?? raw.notas ?? '').trim();
          if (legacy) merged.celularEmergencia = legacy;
        }
        return merged;
      })(),
      motivoConsulta: mergeRecord(vacio.motivoConsulta, o.motivoConsulta),
      antecedentes: mergeRecord(vacio.antecedentes, o.antecedentes),
      desarrolloEvolutivo: mergeRecord(vacio.desarrolloEvolutivo, o.desarrolloEvolutivo),
      areaFamiliarSocial: mergeRecord(vacio.areaFamiliarSocial, o.areaFamiliarSocial),
      evaluacionClinica: mergeRecord(vacio.evaluacionClinica, o.evaluacionClinica),
      resultadosEvaluacion: mergeRecord(vacio.resultadosEvaluacion, o.resultadosEvaluacion),
      diagnostico: mergeRecord(vacio.diagnostico, o.diagnostico),
      planIntervencion: (() => {
        const merged = mergeRecord(vacio.planIntervencion, o.planIntervencion);
        const legacyTipo = String(merged.tipoTerapia ?? '').trim();
        if (!merged.tipoEspecialistaId.trim() && legacyTipo) {
          merged.tipoEspecialistaId = legacyTipo;
        }
        if (!merged.modalidad.trim()) {
          merged.modalidad = 'presencial';
        }
        return {
          ...merged,
          horarioDias: normalizarHorarioDias(merged.horarioDias),
        };
      })(),
      evolucionSesion: mergeRecord(vacio.evolucionSesion, o.evolucionSesion),
      informes: mergeRecord(vacio.informes, o.informes),
      consentimientos: mergeRecord(vacio.consentimientos, o.consentimientos),
    };
  } catch {
    return vacio;
  }
}

export function serializarExpedienteJson(exp: ExpedienteTerapeutico): string {
  return JSON.stringify({ ...exp, version: EXPEDIENTE_VERSION });
}

function linea(clave: string, valor: string | undefined): string {
  const v = richTextToPlain(String(valor ?? '')).trim();
  return v ? `${clave}: ${v}` : '';
}

function bloque(titulo: string, lineas: string[]): string {
  const cuerpo = lineas.filter(Boolean);
  if (!cuerpo.length) return '';
  return `${titulo}\n${cuerpo.join('\n')}`;
}

/** Hidrata expediente desde historia local + datos de admisión/consulta. */
export function expedienteDesdeHistoria(
  h: HistoriaClinica,
  opts?: {
    admision?: Record<string, unknown> | null;
    registro?: Record<string, unknown> | null;
  }
): ExpedienteTerapeutico {
  const base = parseExpedienteJson(h.expedienteJson);
  const adm = opts?.admision ?? {};
  const reg = opts?.registro ?? {};

  const motivoRaw = h.motivo?.replace(/^\[Consulta\]\s*/i, '').replace(/^Motivo:\s*/i, '').trim();
  if (!base.motivoConsulta.descripcion && motivoRaw) {
    base.motivoConsulta.descripcion = motivoRaw;
  }
  const motivoReg = String(
    reg.motivo_consulta ?? reg.motivoconsulta ?? reg.motivo ?? ''
  ).trim();
  if (!base.motivoConsulta.descripcion && motivoReg) {
    base.motivoConsulta.descripcion = motivoReg;
  }

  if (!base.diagnostico.principal && h.diagnostico?.trim() && h.diagnostico !== 'Pendiente') {
    base.diagnostico.principal = h.diagnostico;
  }
  const dxReg = String(reg.diagnostico_cie10 ?? reg.diagnostico ?? '').trim();
  if (!base.diagnostico.codigoCieDsm && dxReg) {
    base.diagnostico.codigoCieDsm = dxReg;
  }

  if (!base.planIntervencion.objetivos && h.planTerapeutico?.trim()) {
    base.planIntervencion.objetivos = h.planTerapeutico;
  }

  if (!base.datosGenerales.distrito) {
    const ubic = ubicacionDesdeFilaPaciente(adm);
    const desdeDireccion = ubic.direccion
      ? distritoParaExpediente(ubic)
      : extraerDistritoDeDireccion(String(h.distrito ?? ''));
    base.datosGenerales.distrito =
      desdeDireccion ||
      String(adm.distrito ?? adm.district ?? h.distrito ?? '').trim() ||
      base.datosGenerales.distrito;
  }
  if (!base.datosGenerales.apoderadoNombre) {
    base.datosGenerales.apoderadoNombre = String(
      adm.apoderado ?? adm.nombre_apoderado ?? adm.tutor ?? ''
    ).trim();
  }
  if (!base.datosGenerales.apoderadoParentesco) {
    base.datosGenerales.apoderadoParentesco = String(
      adm.parentesco ?? adm.parentesco_apoderado ?? ''
    ).trim();
  }

  if (!base.antecedentes.postnatales && h.antecedentes?.trim()) {
    base.antecedentes.postnatales = h.antecedentes;
  }

  return base;
}

export function formatearEvolucionSesiones(evoluciones: EvolucionApiItem[]): string {
  if (!evoluciones.length) return '';
  const lineas: string[] = [];
  for (const ev of evoluciones) {
    const codigo =
      normalizarCodigoEvolucion(ev.id_evolucion) ??
      normalizarCodigoEvolucion(String(ev.id ?? '')) ??
      'EV';
    const fecha = String(ev.fecha_hora ?? '').trim();
    const partes = [
      ev.subjetivo,
      ev.objetivo,
      ev.evaluacion,
      ev.plan,
      ev.tratamiento,
      ev.observaciones,
      ev.sintomas,
    ]
      .map((p) => String(p ?? '').trim())
      .filter(Boolean);
    if (!partes.length) continue;
    lineas.push(
      `${codigo}${fecha ? ` · ${fecha}` : ''}\n${partes.join('\n')}`
    );
  }
  return lineas.join('\n\n');
}

export function textoSeccionExpediente(
  seccion: SeccionExpedienteKey,
  exp: ExpedienteTerapeutico,
  h: HistoriaClinica,
  evoluciones: EvolucionApiItem[]
): string {
  const f = (s: string | undefined) => richTextToPlain(String(s ?? '')).trim();

  switch (seccion) {
    case 'datosGenerales':
      return bloque('Datos generales del paciente', [
        linea('Código', h.codigo),
        linea('Fecha de ingreso', h.fechaIngreso),
        linea('Paciente', h.paciente),
        linea('Documento', `${h.tipoDocumento || 'DNI'} ${h.dni}`),
        linea('Edad', h.edad ? `${h.edad} años` : ''),
        linea('Sexo', h.genero),
        linea('Teléfono', h.telefono),
        linea('Correo', h.email),
        linea('Distrito', f(exp.datosGenerales.distrito) || h.distrito),
        linea('Terapeuta', h.terapeuta),
        linea('Apoderado', exp.datosGenerales.apoderadoNombre),
        linea(
          'Vínculo',
          exp.datosGenerales.apoderadoParentesco
            ? etiquetaVinculo(exp.datosGenerales.apoderadoParentesco)
            : ''
        ),
        linea('Celular de emergencia', exp.datosGenerales.celularEmergencia),
      ]);
    case 'motivoConsulta':
      return bloque('Motivo de consulta', [
        f(exp.motivoConsulta.descripcion) || f(h.motivo),
        linea('Quién refiere', exp.motivoConsulta.quienRefiere),
      ]);
    case 'antecedentes':
      return bloque('Antecedentes', [
        bloque('Prenatales', [f(exp.antecedentes.prenatales)]),
        bloque('Perinatales', [f(exp.antecedentes.perinatales)]),
        bloque('Postnatales', [f(exp.antecedentes.postnatales) || f(h.antecedentes)]),
      ].filter(Boolean));
    case 'desarrolloEvolutivo': {
      const d = exp.desarrolloEvolutivo;
      return bloque('Desarrollo evolutivo', [
        linea('Control cefálico', d.controlCefalico),
        linea('Sedestación', d.sedestacion),
        linea('Gateo', d.gateo),
        linea('Marcha', d.marcha),
        linea('Lenguaje inicial', d.lenguajeInicial),
        linea('Control de esfínteres', d.controlEsfinteres),
        f(d.notas),
      ]);
    }
    case 'areaFamiliarSocial': {
      const a = exp.areaFamiliarSocial;
      return bloque('Área familiar y social', [
        linea('Composición familiar', a.composicionFamiliar),
        linea('Dinámica familiar', a.dinamicaFamiliar),
        linea('Relación con padres', a.relacionPadres),
        linea('Escolaridad', a.escolaridad),
        linea('Conducta en casa/colegio', a.conducta),
      ]);
    }
    case 'evaluacionClinica': {
      const e = exp.evaluacionClinica;
      return bloque('Evaluación clínica', [
        linea('Lenguaje', e.lenguaje),
        linea('Cognitivo', e.cognitivo),
        linea('Conductual', e.conductual),
        linea('Emocional', e.emocional),
        linea('Sensorial', e.sensorial),
        linea('Motor', e.motor),
        linea('Observación', e.observacion),
        linea('Pruebas aplicadas', e.pruebasAplicadas),
      ]);
    }
    case 'resultadosEvaluacion':
      return bloque('Resultados de evaluación', [
        bloque('Puntajes', [f(exp.resultadosEvaluacion.puntajes)]),
        bloque('Interpretación', [f(exp.resultadosEvaluacion.interpretacion)]),
      ].filter(Boolean));
    case 'diagnostico':
      return bloque('Diagnóstico', [
        linea('Principal', f(exp.diagnostico.principal) || h.diagnostico),
        linea('Asociados', exp.diagnostico.asociados),
        linea('CIE-10 / DSM-5', exp.diagnostico.codigoCieDsm),
      ]);
    case 'planIntervencion': {
      const p = exp.planIntervencion;
      return bloque('Plan de intervención', [
        linea('Programa', p.programaTerapiaNombre || p.programaTerapiaId),
        linea(
          'Tipo de terapia / especialidad',
          p.especialidadNombre || p.especialidadId
        ),
        linea(
          'Terapia específica',
          p.terapiaEspecificaNombre || p.terapiaEspecificaId
        ),
        linea(
          'Tipo de especialista',
          p.tipoEspecialistaNombre ||
            etiquetaEjeTerapia(p.tipoEspecialistaId || p.tipoTerapia)
        ),
        linea('Modalidad', etiquetaModalidadSesion(p.modalidad) || p.modalidad),
        linea('Nº sesiones', p.numSesiones),
        linea('Frecuencia (sesiones/semana)', p.frecuenciaSemanas),
        linea('Terapeuta', p.terapeutaNombre),
        linea('Fecha inicio', p.fechaInicio),
        linea('Fecha fin', p.fechaFin),
        linea(
          'Días y horarios de atención',
          formatearHorarioDiasTexto(p.horarioDias) ||
            [p.horaInicio, p.horaFin]
              .filter(Boolean)
              .join(' – ')
        ),
        linea('Objetivos', f(p.objetivos) || h.planTerapeutico),
      ]);
    }
    case 'evolucion': {
      const ev = exp.evolucionSesion;
      const partes: string[] = [];
      const bloqueSesion = bloque('Registro por sesión', [
        linea('Fecha', ev.fecha),
        linea('Actividad realizada', ev.actividadRealizada),
        linea('Respuesta del paciente', ev.respuestaPaciente),
        linea('Observaciones', ev.observaciones),
        linea('Asistencia', ev.asistioSesion ? 'Asistió' : 'No asistió'),
        linea(
          'Requiere seguimiento',
          ev.requiereSeguimiento ? 'Sí' : 'No'
        ),
        linea('Fecha de seguimiento', ev.fechaSeguimiento),
      ].filter(Boolean));
      if (bloqueSesion) partes.push(bloqueSesion);
      const sesionesApi = formatearEvolucionSesiones(evoluciones);
      if (sesionesApi) partes.push(sesionesApi);
      if (partes.length) return partes.join('\n\n');
      return f(h.evolucion) || 'Sin registro de evolución en esta sesión.';
    }
    case 'informes': {
      const inf = exp.informes;
      return bloque('Informes', [
        bloque('Informe inicial', [f(inf.inicial)]),
        bloque('Informe de progreso', [f(inf.progreso)]),
        bloque('Informe final', [f(inf.final)]),
      ].filter(Boolean));
    }
    case 'consentimientos': {
      const c = exp.consentimientos;
      return bloque('Consentimientos', [
        `Consentimiento informado: ${c.informado ? 'Sí' : 'Pendiente'}`,
        `Uso de datos: ${c.usoDatos ? 'Autorizado' : 'Pendiente'}`,
        `Autorización de intervención: ${c.autorizacionIntervencion ? 'Sí' : 'Pendiente'}`,
        f(c.notas),
      ]);
    }
    default:
      return '';
  }
}

/** Sincroniza campos legacy de HistoriaClinica desde el expediente estructurado. */
function formatearEvolucionSesionTexto(ev: ExpedienteTerapeutico['evolucionSesion']): string {
  const lineas = [
    ev.fecha.trim() ? `Fecha: ${ev.fecha.trim()}` : '',
    ev.actividadRealizada.trim() ? `Actividad: ${ev.actividadRealizada.trim()}` : '',
    ev.respuestaPaciente.trim() ? `Respuesta: ${ev.respuestaPaciente.trim()}` : '',
    ev.observaciones.trim() ? `Observaciones: ${ev.observaciones.trim()}` : '',
    ev.asistioSesion ? 'Asistencia: Asistió' : 'Asistencia: No asistió',
    ev.requiereSeguimiento ? 'Requiere seguimiento: Sí' : '',
    ev.fechaSeguimiento.trim() ? `Fecha de seguimiento: ${ev.fechaSeguimiento.trim()}` : '',
  ].filter(Boolean);
  return lineas.join('\n');
}

const MODULOS_RESUMEN_SEGUIMIENTO = MODULOS_EXPEDIENTE.filter(
  (m) => m.key !== 'seguimientoEvolutivo'
);

export type ResumenModuloExpediente = {
  num: number;
  label: string;
  texto: string;
};

/** Bloques de solo lectura para el módulo 5 (módulos 1–4 completados). */
export function resumenExpedienteModulos1a4(
  exp: ExpedienteTerapeutico,
  h: HistoriaClinica,
  opts?: { cieCodigo?: string; cieNombre?: string }
): ResumenModuloExpediente[] {
  const expDx = { ...exp };
  if (opts?.cieCodigo?.trim()) {
    expDx.diagnostico = {
      ...expDx.diagnostico,
      codigoCieDsm: opts.cieCodigo.trim(),
    };
  }
  return MODULOS_RESUMEN_SEGUIMIENTO.map((mod) => ({
    num: mod.num,
    label: mod.label,
    texto: textoModuloExpediente(mod.key, expDx, h, []),
  }));
}

/** @deprecated Use resumenExpedienteModulos1a4 */
export const resumenExpedienteSecciones1a9 = resumenExpedienteModulos1a4;

/** Resumen de los 5 módulos del expediente para la vista de resultados. */
export function resumenExpediente5ModulosParaResultados(
  exp: ExpedienteTerapeutico,
  h: HistoriaClinica,
  opts?: { cieCodigo?: string; cieNombre?: string }
): ResumenModuloExpediente[] {
  const expDx = { ...exp };
  if (opts?.cieCodigo?.trim()) {
    expDx.diagnostico = {
      ...expDx.diagnostico,
      codigoCieDsm: opts.cieCodigo.trim(),
    };
  }
  return MODULOS_EXPEDIENTE.map((mod) => ({
    num: mod.num,
    label: mod.label,
    texto: textoModuloExpediente(mod.key, expDx, h, []),
  }));
}

export function historiaParchesDesdeExpediente(
  exp: ExpedienteTerapeutico
): Partial<HistoriaClinica> {
  const motivo = exp.motivoConsulta.descripcion.trim();
  const dx =
    richTextToPlain(exp.diagnostico.principal).trim() || exp.diagnostico.codigoCieDsm.trim();
  const plan = exp.planIntervencion.objetivos.trim();
  const evolTexto = formatearEvolucionSesionTexto(exp.evolucionSesion);
  return {
    expedienteJson: serializarExpedienteJson(exp),
    ...(motivo ? { motivo: `[Consulta]\nMotivo: ${motivo}` } : {}),
    ...(dx ? { diagnostico: dx } : {}),
    ...(plan ? { planTerapeutico: plan } : {}),
    ...(evolTexto ? { evolucion: evolTexto } : {}),
    distrito: exp.datosGenerales.distrito.trim() || undefined,
  };
}
