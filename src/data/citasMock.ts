/** Tipos y utilidades de fechas para el módulo de citas. */

import type { CitaPrioridad } from '@/lib/citaPrioridad';
import { normalizarFechaIso } from '@/lib/fechaPeru';

/** Situación de la cita en UI (columna/filtro «Prioridad»: Programada, Atendida, Cancelada). */
export type CitaEstado = 'Programada' | 'Atendida' | 'Cancelada';

export const ETIQUETA_SITUACION_CITA: Record<CitaEstado, string> = {
  Programada: 'Programada',
  Atendida: 'Atendida',
  Cancelada: 'Cancelada',
};

export const ESTILO_SITUACION_CITA: Record<CitaEstado, string> = {
  Programada: 'bg-yellow-100 text-yellow-700',
  Atendida: 'bg-blue-100 text-blue-700',
  Cancelada: 'bg-red-100 text-red-700',
};

export type Cita = {
  id: number;
  backendId?: string;
  paciente: string;
  tipoDocumento?: string;
  dni: string;
  areaClinica: string;
  especialidad?: string;
  especialidadId?: string;
  fecha: string;
  hora: string;
  estado: CitaEstado;
  prioridad: CitaPrioridad;
  terapeuta: string;
  notas: string;
  motivoCancelacion?: string;
};
export function fechaHoyPeru(): Date {
  const iso = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function fechaHoyPeruStr(): string {
  const d = fechaHoyPeru();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function parseFechaDDMMYYYY(s: string): Date | null {
  if (!s) return null;
  const iso = normalizarFechaIso(s);
  if (!iso) return null;
  const d = new Date(`${iso}T12:00:00`);
  return Number.isFinite(d.getTime()) ? d : null;
}

export function diasHasta(fecha: Date, desde: Date = fechaHoyPeru()): number {
  const ms = fecha.getTime() - desde.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}
