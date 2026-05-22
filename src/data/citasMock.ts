/** Tipos y utilidades de fechas para el módulo de citas. */

import type { CitaPrioridad } from '@/lib/citaPrioridad';

export type CitaEstado = 'Confirmada' | 'Pendiente' | 'Cancelada' | 'Completada';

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
  const parts = s.trim().split('/');
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts.map((p) => Number.parseInt(p, 10));
  if (!dd || !mm || !yyyy) return null;
  const d = new Date(yyyy, mm - 1, dd);
  return Number.isFinite(d.getTime()) ? d : null;
}

export function diasHasta(fecha: Date, desde: Date = fechaHoyPeru()): number {
  const ms = fecha.getTime() - desde.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}
