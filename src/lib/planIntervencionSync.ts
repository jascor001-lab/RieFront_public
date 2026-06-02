import { normalizarModalidadSesion } from '@/lib/catalogoTablasMaestras';
import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';
import {
  legacyHorasDesdeHorarioDias,
  normalizarHorarioDias,
  parseHorarioDiasJson,
  serializarHorarioDias,
} from '@/lib/planHorarioAtencion';
import { resultadoSeguimientoVacio, type ResultadoSeguimientoInput } from '@/lib/resultadoBd';

export type PlanIntervencion = ExpedienteTerapeutico['planIntervencion'];
export type EvolucionSesion = ExpedienteTerapeutico['evolucionSesion'];

/** Formulario de resultado nuevo con plan y evolución del expediente. */
export function resultadoConPlanInicial(
  consultaId: string,
  plan: PlanIntervencion,
  evolucion?: EvolucionSesion
): ResultadoSeguimientoInput {
  return {
    ...resultadoSeguimientoVacio(consultaId),
    ...resultadoPatchDesdePlan(plan),
    ...resultadoPatchDesdeEvolucion(evolucion),
    tipoServicioClinico: 'TERAPIA_APOYO',
    terapiaTipo: normalizarModalidadSesion(plan.modalidad) || 'presencial',
  };
}

export function resultadoPatchDesdeEvolucion(
  ev?: EvolucionSesion
): Partial<ResultadoSeguimientoInput> {
  if (!ev) return {};
  return {
    requiereSeguimiento: ev.requiereSeguimiento,
    fechaSgteRevision: ev.fechaSeguimiento,
  };
}

export function evolucionPatchDesdeResultado(
  form: ResultadoSeguimientoInput,
  evActual: EvolucionSesion
): Partial<EvolucionSesion> {
  return {
    requiereSeguimiento: form.requiereSeguimiento,
    fechaSeguimiento: form.fechaSgteRevision.trim() || evActual.fechaSeguimiento,
  };
}

export function resultadoPatchDesdePlan(
  plan: PlanIntervencion
): Partial<ResultadoSeguimientoInput> {
  const p = planConHorarioNormalizado(plan);
  const modalidad = normalizarModalidadSesion(p.modalidad) || 'presencial';
  return {
    tipoServicioClinico: 'TERAPIA_APOYO',
    terapiaTipo: modalidad,
    terapiaSesiones: p.numSesiones,
    terapiaFrecuenciaSemanas: p.frecuenciaSemanas,
    terapiaTerapeutaId: p.terapeutaId,
    terapiaTerapeutaNombre: p.terapeutaNombre,
    terapiaEstado: p.estado || 'programada',
    terapiaNotas: p.objetivos,
    terapiaPrecioBase: p.precioBase,
    terapiaPrecioMateriales: p.precioMateriales,
    terapiaPrecioTotalEstablecido: p.precioTotal,
    terapiaHoraInicio: p.horaInicio,
    terapiaHoraFin: p.horaFin,
    terapiaDiaInicio: p.fechaInicio,
    terapiaDiaFin: p.fechaFin,
    terapiaHorarioDias: serializarHorarioDias(p.horarioDias),
  };
}

export function planDesdeResultadoForm(
  form: ResultadoSeguimientoInput,
  planActual: PlanIntervencion
): PlanIntervencion {
  return planConHorarioNormalizado({
    ...planActual,
    modalidad:
      normalizarModalidadSesion(form.terapiaTipo) ||
      normalizarModalidadSesion(planActual.modalidad) ||
      'presencial',
    numSesiones: form.terapiaSesiones.trim() || planActual.numSesiones,
    frecuenciaSemanas: form.terapiaFrecuenciaSemanas.trim() || planActual.frecuenciaSemanas,
    terapeutaId: form.terapiaTerapeutaId.trim() || planActual.terapeutaId,
    terapeutaNombre: form.terapiaTerapeutaNombre.trim() || planActual.terapeutaNombre,
    estado: form.terapiaEstado.trim() || planActual.estado,
    objetivos: form.terapiaNotas.trim() || planActual.objetivos,
    precioBase: form.terapiaPrecioBase.trim() || planActual.precioBase,
    precioMateriales: form.terapiaPrecioMateriales.trim() || planActual.precioMateriales,
    precioTotal: form.terapiaPrecioTotalEstablecido.trim() || planActual.precioTotal,
    horarioDias: (() => {
      const parsed = parseHorarioDiasJson(form.terapiaHorarioDias);
      return parsed.length ? parsed : planActual.horarioDias ?? [];
    })(),
    horaInicio: form.terapiaHoraInicio.trim() || planActual.horaInicio,
    horaFin: form.terapiaHoraFin.trim() || planActual.horaFin,
    fechaInicio: form.terapiaDiaInicio.trim() || planActual.fechaInicio,
    fechaFin: form.terapiaDiaFin.trim() || planActual.fechaFin,
  });
}

export function planPatchDesdeResultado(
  form: ResultadoSeguimientoInput,
  planActual: PlanIntervencion
): Partial<PlanIntervencion> {
  const next = planDesdeResultadoForm(form, planActual);
  return {
    modalidad: next.modalidad,
    numSesiones: next.numSesiones,
    frecuenciaSemanas: next.frecuenciaSemanas,
    terapeutaId: next.terapeutaId,
    terapeutaNombre: next.terapeutaNombre,
    estado: next.estado,
    objetivos: next.objetivos,
    precioBase: next.precioBase,
    precioMateriales: next.precioMateriales,
    precioTotal: next.precioTotal,
    horarioDias: next.horarioDias,
    horaInicio: next.horaInicio,
    horaFin: next.horaFin,
    fechaInicio: next.fechaInicio,
    fechaFin: next.fechaFin,
  };
}

/** Normaliza días y sincroniza campos legacy sin forzar la misma hora en todos los días. */
export function planConHorarioNormalizado(plan: PlanIntervencion): PlanIntervencion {
  const horarioDias = normalizarHorarioDias(plan.horarioDias);
  const legacy = legacyHorasDesdeHorarioDias(horarioDias);
  return {
    ...plan,
    horarioDias,
    horaInicio: legacy.horaInicio || plan.horaInicio,
    horaFin: legacy.horaFin || plan.horaFin,
  };
}

export function resultadoPatchDesdePlanParcial(
  patch: Partial<PlanIntervencion>,
  planBase: PlanIntervencion
): Partial<ResultadoSeguimientoInput> {
  return resultadoPatchDesdePlan({ ...planBase, ...patch });
}
