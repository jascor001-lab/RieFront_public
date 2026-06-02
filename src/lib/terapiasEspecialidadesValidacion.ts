import {
  DIAS_SEMANA_ATENCION,
  contarDiasActivos,
  normalizarHorarioDias,
} from '@/lib/planHorarioAtencion';
import type { PlanIntervencion } from '@/lib/planIntervencionSync';

const t = (s: string | undefined) => String(s ?? '').trim();

export function validarSubtabEspecialidad(plan: PlanIntervencion): string | null {
  if (!t(plan.especialidadId)) return 'Seleccione la especialidad.';
  return null;
}

export function validarSubtabTerapia(plan: PlanIntervencion): string | null {
  const errEsp = validarSubtabEspecialidad(plan);
  if (errEsp) return errEsp;
  if (!t(plan.terapiaEspecificaId)) return 'Seleccione la terapia específica.';
  if (!t(plan.modalidad)) return 'Seleccione la modalidad.';
  if (!t(plan.terapeutaNombre) && !t(plan.terapeutaId)) return 'Seleccione el terapeuta.';
  return null;
}

export function validarSubtabHorario(plan: PlanIntervencion): string | null {
  const errTer = validarSubtabTerapia(plan);
  if (errTer) return errTer;
  if (!t(plan.fechaInicio)) return 'Indique el inicio del programa.';
  if (!t(plan.fechaFin)) return 'Indique el fin del programa.';
  if (plan.fechaFin < plan.fechaInicio) {
    return 'La fecha de fin debe ser posterior o igual al inicio.';
  }
  const dias = normalizarHorarioDias(plan.horarioDias ?? []);
  if (contarDiasActivos(dias) === 0) {
    return 'Seleccione al menos un día de terapia.';
  }
  const sinHora = dias.find((d) => !t(d.horaInicio) || !t(d.horaFin));
  if (sinHora) {
    const meta = DIAS_SEMANA_ATENCION.find((x) => x.iso === sinHora.diaSemana);
    return `Indique hora de inicio y fin para ${meta?.label ?? 'cada día seleccionado'}.`;
  }
  return null;
}

/** Validación completa al guardar programa. */
export function validarTerapiasEspecialidades(plan: PlanIntervencion): string | null {
  return validarSubtabHorario(plan);
}
