import {
  normalizarEstadoProgramaTerapia,
  type EstadoProgramaTerapia,
} from '@/lib/catalogoProgramaTerapia';
import {
  actualizarEspecialidadEnBd,
  especialidadIdAsignableEnBd,
} from '@/lib/especialidadApi';
import { expedienteTerapeuticoVacio } from '@/lib/expedienteTerapeutico';
import { planConHorarioNormalizado } from '@/lib/planIntervencionSync';
import type { PlanIntervencion } from '@/lib/planIntervencionSync';
import {
  validarSubtabEspecialidad,
  validarSubtabHorario,
  validarSubtabTerapia,
} from '@/lib/terapiasEspecialidadesValidacion';

export type PasoProgramaTerapia = 'especialidad' | 'terapia' | 'horario';

export type ProgramaTerapia = {
  id: string;
  nombre: string;
  actualizadoEn: string;
  estadoPrograma: EstadoProgramaTerapia;
  plan: PlanIntervencion;
  etapas: {
    especialidad: boolean;
    terapia: boolean;
    horario: boolean;
  };
};

const STORAGE_KEY = 'molrie_programas_terapia';

export const EVENTO_PROGRAMAS_TERAPIA = 'molrie-programas-terapia';

export function planIntervencionVacio(): PlanIntervencion {
  return { ...expedienteTerapeuticoVacio().planIntervencion };
}

export function nombreProgramaDesdePlan(plan: PlanIntervencion): string {
  const partes = [
    plan.especialidadNombre.trim(),
    plan.terapiaEspecificaNombre.trim(),
  ].filter(Boolean);
  if (partes.length) return partes.join(' · ');
  return 'Programa sin nombre';
}

function inferirEtapas(plan: PlanIntervencion): ProgramaTerapia['etapas'] {
  return {
    especialidad: !validarSubtabEspecialidad(plan),
    terapia: !validarSubtabTerapia(plan),
    horario: !validarSubtabHorario(plan),
  };
}

export function estadoTerapiaDelPlan(plan: PlanIntervencion): EstadoProgramaTerapia {
  return normalizarEstadoProgramaTerapia(plan.estadoTerapia ?? 'activo');
}

/** Estado visible del registro (programa o terapia inactivos → inactivo). */
export function estadoEfectivoProgramaTerapia(p: ProgramaTerapia): EstadoProgramaTerapia {
  const esp = normalizarEstadoProgramaTerapia(p.estadoPrograma ?? p.plan.estadoPrograma);
  const ter = estadoTerapiaDelPlan(p.plan);
  return esp === 'inactivo' || ter === 'inactivo' ? 'inactivo' : 'activo';
}

export function programaTerapiaEstaEfectivamenteActivo(p: ProgramaTerapia): boolean {
  return estadoEfectivoProgramaTerapia(p) === 'activo';
}

/** Programa usable en plan de intervención del expediente. */
export function programaDisponibleEnPlanIntervencion(p: ProgramaTerapia): boolean {
  if (!p.etapas.horario) return false;
  return programaTerapiaEstaEfectivamenteActivo(p);
}

/** Aplica estadoPrograma / estadoTerapia del plan al registro en la lista. */
export function sincronizarEstadoPlanEnPrograma(
  programas: ProgramaTerapia[],
  id: string,
  planParcial: Pick<PlanIntervencion, 'estadoPrograma' | 'estadoTerapia'>
): ProgramaTerapia[] {
  const existe = programas.some((p) => p.id === id);
  if (!existe) return programas;
  const ahora = new Date().toISOString();
  return programas.map((p) => {
    if (p.id !== id) return p;
    const estadoPrograma = normalizarEstadoProgramaTerapia(
      planParcial.estadoPrograma ?? p.plan.estadoPrograma
    );
    const estadoTerapia = normalizarEstadoProgramaTerapia(
      planParcial.estadoTerapia ?? p.plan.estadoTerapia ?? 'activo'
    );
    const estadoProgEfectivo =
      estadoPrograma === 'inactivo' || estadoTerapia === 'inactivo' ? 'inactivo' : 'activo';
    const plan = {
      ...p.plan,
      estadoPrograma: estadoProgEfectivo,
      estadoTerapia,
    };
    return {
      ...p,
      actualizadoEn: ahora,
      estadoPrograma: estadoProgEfectivo,
      plan,
    };
  });
}

/** Parche de estado en el plan del formulario (especialidad / terapia). */
export function parcheEstadoEnPlan(
  plan: PlanIntervencion,
  nuevoEstado: EstadoProgramaTerapia
): Partial<PlanIntervencion> {
  if (nuevoEstado === 'inactivo') {
    return { estadoPrograma: 'inactivo', estadoTerapia: 'inactivo' };
  }
  return { estadoPrograma: 'activo', estadoTerapia: 'activo' };
}

/** El formulario muestra los datos de este registro (misma especialidad / terapia). */
export function planFormularioCorrespondeAPrograma(
  plan: PlanIntervencion,
  prog: ProgramaTerapia,
  programaEditandoId: string | null
): boolean {
  if (programaEditandoId === prog.id) return true;
  const espPlan = trim(plan.especialidadId);
  const espProg = trim(prog.plan.especialidadId);
  if (!espPlan || espPlan !== espProg) return false;
  const terPlan = trim(plan.terapiaEspecificaId);
  const terProg = trim(prog.plan.terapiaEspecificaId);
  if (terPlan && terProg && terPlan !== terProg) return false;
  return true;
}

/** Activa o inactiva un registro sin eliminarlo del listado. */
export function cambiarEstadoProgramaTerapia(
  programas: ProgramaTerapia[],
  id: string,
  nuevoEstado: EstadoProgramaTerapia
): ProgramaTerapia[] {
  const existe = programas.some((p) => p.id === id);
  if (!existe) return programas;
  const ahora = new Date().toISOString();
  return programas.map((p) => {
    if (p.id !== id) return p;
    const plan =
      nuevoEstado === 'inactivo'
        ? { ...p.plan, estadoPrograma: 'inactivo' as const, estadoTerapia: 'inactivo' as const }
        : { ...p.plan, estadoPrograma: 'activo' as const, estadoTerapia: 'activo' as const };
    return {
      ...p,
      actualizadoEn: ahora,
      estadoPrograma: nuevoEstado,
      plan,
    };
  });
}

/** Inactivo en especialidad → todos los registros con el mismo id de catálogo. */
export function aplicarEstadoGlobalPorEspecialidad(
  programas: ProgramaTerapia[],
  especialidadId: string,
  estado: EstadoProgramaTerapia
): ProgramaTerapia[] {
  const id = trim(especialidadId);
  if (!id) return programas;
  return programas.map((p) => {
    if (trim(p.plan.especialidadId) !== id) return p;
    const plan =
      estado === 'inactivo'
        ? { ...p.plan, estadoPrograma: estado, estadoTerapia: 'inactivo' as const }
        : { ...p.plan, estadoPrograma: estado };
    return { ...p, estadoPrograma: estado, plan };
  });
}

export async function sincronizarActivoEspecialidadEnCatalogo(
  especialidadId: string,
  activo: boolean
): Promise<void> {
  if (!especialidadIdAsignableEnBd(especialidadId)) return;
  try {
    await actualizarEspecialidadEnBd(especialidadId, { activo });
  } catch {
    /* catálogo opcional */
  }
}

function normalizarPrograma(raw: ProgramaTerapia): ProgramaTerapia {
  const plan = planConHorarioNormalizado(raw.plan ?? planIntervencionVacio());
  const estadoPrograma = normalizarEstadoProgramaTerapia(
    raw.estadoPrograma ?? plan.estadoPrograma
  );
  const estadoTerapia = estadoTerapiaDelPlan(plan);
  const planConEstado = { ...plan, estadoPrograma, estadoTerapia };
  const etapas = raw.etapas ?? inferirEtapas(planConEstado);
  return {
    ...raw,
    plan: planConEstado,
    estadoPrograma,
    etapas,
    nombre: raw.nombre?.trim() || nombreProgramaDesdePlan(planConEstado),
  };
}

export function leerProgramasTerapia(): ProgramaTerapia[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ProgramaTerapia[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizarPrograma);
  } catch {
    return [];
  }
}

/** Solo programas completos y activos (para plan de intervención). */
export function leerProgramasParaPlanIntervencion(): ProgramaTerapia[] {
  return leerProgramasTerapia().filter(programaDisponibleEnPlanIntervencion);
}

export function guardarProgramasTerapia(programas: ProgramaTerapia[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(programas));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EVENTO_PROGRAMAS_TERAPIA));
  }
}

const trim = (s: string | undefined) => String(s ?? '').trim();

function planSoloEspecialidad(plan: PlanIntervencion): PlanIntervencion {
  const base = planIntervencionVacio();
  return {
    ...base,
    especialidadId: plan.especialidadId,
    especialidadNombre: plan.especialidadNombre,
    estadoPrograma: normalizarEstadoProgramaTerapia(plan.estadoPrograma),
  };
}

function especialidadCambio(guardado: PlanIntervencion, formulario: PlanIntervencion): boolean {
  return trim(guardado.especialidadId) !== trim(formulario.especialidadId);
}

/** Copia profunda para no compartir referencias entre registros. */
export function clonarPlanIntervencion(plan: PlanIntervencion): PlanIntervencion {
  return planConHorarioNormalizado(JSON.parse(JSON.stringify(plan)) as PlanIntervencion);
}

/** El formulario difiere del último guardado en ese paso (evita mezclar pestañas). */
export function pasoTieneCambiosSinGuardar(
  paso: PasoProgramaTerapia,
  guardado: PlanIntervencion,
  formulario: PlanIntervencion
): boolean {
  if (paso === 'especialidad') {
    return (
      trim(guardado.especialidadId) !== trim(formulario.especialidadId) ||
      trim(guardado.especialidadNombre) !== trim(formulario.especialidadNombre) ||
      normalizarEstadoProgramaTerapia(guardado.estadoPrograma) !==
        normalizarEstadoProgramaTerapia(formulario.estadoPrograma)
    );
  }
  if (paso === 'terapia') {
    return (
      trim(guardado.terapiaEspecificaId) !== trim(formulario.terapiaEspecificaId) ||
      trim(guardado.terapiaEspecificaNombre) !== trim(formulario.terapiaEspecificaNombre) ||
      trim(guardado.modalidad) !== trim(formulario.modalidad) ||
      trim(guardado.terapeutaId) !== trim(formulario.terapeutaId) ||
      trim(guardado.terapeutaNombre) !== trim(formulario.terapeutaNombre) ||
      estadoTerapiaDelPlan(guardado) !== estadoTerapiaDelPlan(formulario)
    );
  }
  const g = planConHorarioNormalizado(guardado);
  const f = planConHorarioNormalizado(formulario);
  return (
    trim(g.fechaInicio) !== trim(f.fechaInicio) ||
    trim(g.fechaFin) !== trim(f.fechaFin) ||
    trim(g.horaInicio) !== trim(f.horaInicio) ||
    trim(g.horaFin) !== trim(f.horaFin) ||
    g.frecuenciaSemanas !== f.frecuenciaSemanas ||
    g.numSesiones !== f.numSesiones ||
    JSON.stringify(g.horarioDias ?? []) !== JSON.stringify(f.horarioDias ?? [])
  );
}

export function subtabInicialParaPrograma(prog: ProgramaTerapia | null): PasoProgramaTerapia {
  if (!prog) return 'especialidad';
  if (!prog.etapas.especialidad) return 'especialidad';
  if (!prog.etapas.terapia) return 'terapia';
  if (!prog.etapas.horario) return 'horario';
  return 'especialidad';
}

export type ResultadoGuardarPaso = {
  programas: ProgramaTerapia[];
  id: string;
  mensaje: string;
};

export function guardarPasoPrograma(
  paso: PasoProgramaTerapia,
  plan: PlanIntervencion,
  programas: ProgramaTerapia[],
  editandoId: string | null
): ResultadoGuardarPaso {
  const err =
    paso === 'especialidad'
      ? validarSubtabEspecialidad(plan)
      : paso === 'terapia'
        ? validarSubtabTerapia(plan)
        : validarSubtabHorario(plan);
  if (err) throw new Error(err);

  const ahora = new Date().toISOString();
  const existente = editandoId ? programas.find((p) => p.id === editandoId) : null;

  if (paso === 'especialidad') {
    const planEsp = planSoloEspecialidad(plan);
    if (existente) {
      const espCambio = especialidadCambio(existente.plan, plan);
      const planActualizado = espCambio
        ? planEsp
        : {
            ...existente.plan,
            especialidadId: plan.especialidadId,
            especialidadNombre: plan.especialidadNombre,
            estadoPrograma: planEsp.estadoPrograma,
          };
      const etapasActualizadas = espCambio
        ? { especialidad: true, terapia: false, horario: false }
        : { ...existente.etapas, especialidad: true };
      let next: ProgramaTerapia[] = programas.map((p) =>
        p.id === editandoId
          ? {
              ...p,
              nombre: nombreProgramaDesdePlan(planActualizado) || planEsp.especialidadNombre || p.nombre,
              actualizadoEn: ahora,
              estadoPrograma: normalizarEstadoProgramaTerapia(planActualizado.estadoPrograma),
              plan: planActualizado,
              etapas: etapasActualizadas,
            }
          : p
      );
      if (planEsp.estadoPrograma === 'inactivo') {
        next = aplicarEstadoGlobalPorEspecialidad(
          next,
          plan.especialidadId,
          'inactivo'
        );
      }
      return {
        programas: next,
        id: editandoId!,
        mensaje: espCambio
          ? 'Especialidad actualizada. Vuelva a generar terapia y horario.'
          : planEsp.estadoPrograma === 'inactivo'
            ? 'Especialidad guardada como inactiva. Todos los registros con esta especialidad quedaron inactivos.'
            : 'Especialidad guardada.',
      };
    }
    const nuevo: ProgramaTerapia = {
      id: `prog-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      nombre: planEsp.especialidadNombre || nombreProgramaDesdePlan(planEsp),
      actualizadoEn: ahora,
      estadoPrograma: normalizarEstadoProgramaTerapia(planEsp.estadoPrograma),
      plan: planEsp,
      etapas: { especialidad: true, terapia: false, horario: false },
    };
    let lista = [nuevo, ...programas];
    if (planEsp.estadoPrograma === 'inactivo') {
      lista = aplicarEstadoGlobalPorEspecialidad(lista, plan.especialidadId, 'inactivo');
    }
    return {
      programas: lista,
      id: nuevo.id,
      mensaje:
        planEsp.estadoPrograma === 'inactivo'
          ? 'Especialidad generada como inactiva (afecta a todos los registros con esta especialidad).'
          : 'Especialidad generada.',
    };
  }

  if (!existente) {
    throw new Error('Primero genere la especialidad en el paso 1.');
  }

  if (paso === 'terapia') {
    if (especialidadCambio(existente.plan, plan)) {
      throw new Error(
        'La especialidad del formulario no coincide con la guardada. Pulse Generar especialidad en el paso 1.'
      );
    }
    const estadoPrograma = normalizarEstadoProgramaTerapia(
      existente.plan.estadoPrograma ?? plan.estadoPrograma
    );
    const estadoTerapia = estadoTerapiaDelPlan(plan);
    const planMerge = planConHorarioNormalizado({
      ...existente.plan,
      especialidadId: plan.especialidadId,
      especialidadNombre: plan.especialidadNombre,
      terapiaEspecificaId: plan.terapiaEspecificaId,
      terapiaEspecificaNombre: plan.terapiaEspecificaNombre,
      modalidad: plan.modalidad,
      terapeutaId: plan.terapeutaId,
      terapeutaNombre: plan.terapeutaNombre,
      estadoPrograma,
      estadoTerapia,
    });
    const estadoProgEfectivo: EstadoProgramaTerapia =
      estadoPrograma === 'inactivo' || estadoTerapia === 'inactivo' ? 'inactivo' : 'activo';
    const next: ProgramaTerapia[] = programas.map((p) =>
      p.id === editandoId
        ? {
            ...p,
            nombre: nombreProgramaDesdePlan(planMerge),
            actualizadoEn: ahora,
            estadoPrograma: estadoProgEfectivo,
            plan: { ...planMerge, estadoPrograma: estadoProgEfectivo, estadoTerapia },
            etapas: { ...p.etapas, especialidad: true, terapia: true, horario: false },
          }
        : p
    );
    return { programas: next, id: editandoId!, mensaje: 'Terapia guardada.' };
  }

  if (pasoTieneCambiosSinGuardar('terapia', existente.plan, plan)) {
    throw new Error(
      'Hay cambios de terapia sin guardar. Pulse Generar terapia en el paso 2 antes del horario.'
    );
  }
  const estadoEsp = normalizarEstadoProgramaTerapia(existente.plan.estadoPrograma);
  const estadoTer = estadoTerapiaDelPlan(existente.plan);
  const estadoProgEfectivo: EstadoProgramaTerapia =
    estadoEsp === 'inactivo' || estadoTer === 'inactivo' ? 'inactivo' : 'activo';
  const planCompleto = planConHorarioNormalizado({
    ...existente.plan,
    especialidadId: plan.especialidadId,
    especialidadNombre: plan.especialidadNombre,
    terapiaEspecificaId: plan.terapiaEspecificaId,
    terapiaEspecificaNombre: plan.terapiaEspecificaNombre,
    modalidad: plan.modalidad,
    terapeutaId: plan.terapeutaId,
    terapeutaNombre: plan.terapeutaNombre,
    fechaInicio: plan.fechaInicio,
    fechaFin: plan.fechaFin,
    frecuenciaSemanas: plan.frecuenciaSemanas,
    horarioDias: plan.horarioDias,
    horaInicio: plan.horaInicio,
    horaFin: plan.horaFin,
    numSesiones: plan.numSesiones,
    estadoPrograma: estadoProgEfectivo,
    estadoTerapia: estadoTer,
  });
  const next: ProgramaTerapia[] = programas.map((p) =>
    p.id === editandoId
      ? {
          ...p,
          nombre: nombreProgramaDesdePlan(planCompleto),
          actualizadoEn: ahora,
          estadoPrograma: estadoProgEfectivo,
          plan: planCompleto,
          etapas: { especialidad: true, terapia: true, horario: true },
        }
      : p
  );
  return { programas: next, id: editandoId!, mensaje: 'Horario guardado. Programa listo para el expediente.' };
}

/** Campos de terapia/horario copiados al expediente al elegir un programa. */
export function camposTerapiaDesdePlanPrograma(
  planPrograma: PlanIntervencion
): Partial<PlanIntervencion> {
  const p = planConHorarioNormalizado(planPrograma);
  return {
    especialidadId: p.especialidadId,
    especialidadNombre: p.especialidadNombre,
    terapiaEspecificaId: p.terapiaEspecificaId,
    terapiaEspecificaNombre: p.terapiaEspecificaNombre,
    tipoEspecialistaId: p.tipoEspecialistaId,
    tipoEspecialistaNombre: p.tipoEspecialistaNombre,
    tipoTerapia: p.tipoTerapia,
    modalidad: p.modalidad,
    numSesiones: p.numSesiones,
    frecuenciaSemanas: p.frecuenciaSemanas,
    fechaInicio: p.fechaInicio,
    fechaFin: p.fechaFin,
    horarioDias: p.horarioDias,
    horaInicio: p.horaInicio,
    horaFin: p.horaFin,
    terapeutaId: p.terapeutaId,
    terapeutaNombre: p.terapeutaNombre,
    estadoPrograma: p.estadoPrograma,
    estado: p.estado,
  };
}

export function patchPlanIntervencionDesdePrograma(
  planActual: PlanIntervencion,
  programa: ProgramaTerapia
): Partial<PlanIntervencion> {
  return {
    programaTerapiaId: programa.id,
    programaTerapiaNombre: programa.nombre,
    ...camposTerapiaDesdePlanPrograma(programa.plan),
    objetivos: planActual.objetivos,
  };
}

export function crearProgramaTerapia(
  plan: PlanIntervencion,
  nombre?: string
): ProgramaTerapia {
  const planNorm = planConHorarioNormalizado(plan);
  const etapas = inferirEtapas(planNorm);
  return {
    id: `prog-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    nombre: nombre?.trim() || nombreProgramaDesdePlan(planNorm),
    actualizadoEn: new Date().toISOString(),
    estadoPrograma: normalizarEstadoProgramaTerapia(planNorm.estadoPrograma),
    plan: planNorm,
    etapas,
  };
}

export function contarProgramasPorPaso(programas: ProgramaTerapia[]) {
  return {
    especialidad: programas.filter((p) => p.etapas.especialidad).length,
    terapia: programas.filter((p) => p.etapas.terapia).length,
    horario: programas.filter((p) => p.etapas.horario).length,
  };
}
