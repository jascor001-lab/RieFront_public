import { formatearFechaDdMmYyyy } from '@/lib/fechaPeru';
import {
  horasCompartidasDesdeHorarioDias,
  horarioTieneHorasDistintas,
  listarHorarioDiasDetalle,
  type HorarioDiaAtencion,
} from '@/lib/planHorarioAtencion';
import { planConHorarioNormalizado } from '@/lib/planIntervencionSync';
import {
  estadoEfectivoProgramaTerapia,
  nombreProgramaDesdePlan,
  programaDisponibleEnPlanIntervencion,
  type ProgramaTerapia,
} from '@/lib/programaTerapia';

export type ResumenProgramaTerapia = {
  id: string;
  titulo: string;
  especialidad: string;
  terapia: string;
  terapeuta: string;
  diasTexto: string;
  fechaTexto: string;
  horaTexto: string;
  etapas: ProgramaTerapia['etapas'];
  estadoPrograma: ProgramaTerapia['estadoPrograma'];
  listoExpediente: boolean;
};

function diasTextoDesdeHorario(dias: HorarioDiaAtencion[]): string {
  const items = listarHorarioDiasDetalle(dias);
  if (!items.length) return '';
  return items.map((d) => d.corto || d.label).join(', ');
}

function horaTextoDesdeHorario(dias: HorarioDiaAtencion[]): string {
  const items = listarHorarioDiasDetalle(dias).filter((d) => d.horaInicio && d.horaFin);
  if (!items.length) return '';
  if (horarioTieneHorasDistintas(dias)) {
    return items.map((d) => `${d.corto} ${d.horaInicio}–${d.horaFin}`).join(' · ');
  }
  const { horaInicio, horaFin } = horasCompartidasDesdeHorarioDias(dias);
  return horaInicio && horaFin ? `${horaInicio}–${horaFin}` : '';
}

export function resumenProgramaTerapia(prog: ProgramaTerapia): ResumenProgramaTerapia {
  const p = planConHorarioNormalizado(prog.plan);
  const horarioDias = p.horarioDias ?? [];
  const fechaTexto =
    p.fechaInicio && p.fechaFin
      ? `${formatearFechaDdMmYyyy(p.fechaInicio)} – ${formatearFechaDdMmYyyy(p.fechaFin)}`
      : '';

  return {
    id: prog.id,
    titulo: prog.nombre?.trim() || nombreProgramaDesdePlan(p),
    especialidad: p.especialidadNombre.trim(),
    terapia: p.terapiaEspecificaNombre.trim(),
    terapeuta: p.terapeutaNombre.trim(),
    diasTexto: prog.etapas.horario ? diasTextoDesdeHorario(horarioDias) : '',
    fechaTexto,
    horaTexto: prog.etapas.horario ? horaTextoDesdeHorario(horarioDias) : '',
    etapas: prog.etapas,
    estadoPrograma: estadoEfectivoProgramaTerapia(prog),
    listoExpediente: programaDisponibleEnPlanIntervencion(prog),
  };
}

export function etiquetaOpcionProgramaTerapia(prog: ProgramaTerapia): string {
  const r = resumenProgramaTerapia(prog);
  const partes = [r.especialidad, r.terapia].filter(Boolean);
  const base = partes.length ? partes.join(' · ') : r.titulo;
  const horario = [r.diasTexto, r.fechaTexto, r.horaTexto].filter(Boolean).join(' · ');
  if (horario) return `${base} — ${horario}`;
  if (!r.etapas.horario) return `${base} (sin horario)`;
  return base;
}
