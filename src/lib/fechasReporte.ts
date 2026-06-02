/**
 * Utilidades de fechas para reportes: solo períodos con actividad real de pacientes.
 */

import { fechaHoyPeru, parseFechaDDMMYYYY, type Cita } from '@/data/citasMock';

const ANIO_MIN = 2020;

export function anioMaxReporte(): number {
  return fechaHoyPeru().getFullYear() + 1;
}

export function esFechaReporteValida(d: Date): boolean {
  if (!Number.isFinite(d.getTime())) return false;
  const y = d.getFullYear();
  return y >= ANIO_MIN && y <= anioMaxReporte();
}

/** DD/MM/YYYY, ISO (YYYY-MM-DD) o fecha-hora ISO. */
export function parseFechaActividad(raw: string | undefined | null): Date | null {
  if (!raw?.trim()) return null;
  const s = raw.trim();

  const ddmm = parseFechaDDMMYYYY(s);
  if (ddmm && esFechaReporteValida(ddmm)) return ddmm;

  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    if (esFechaReporteValida(d)) return d;
  }

  const parsed = new Date(s.includes('T') ? s : s.replace(' ', 'T'));
  if (esFechaReporteValida(parsed)) return parsed;

  return null;
}

export function parseFechaHoraCita(cita: Pick<Cita, 'fecha' | 'hora'>): Date | null {
  const fecha = parseFechaActividad(cita.fecha);
  if (!fecha) return null;
  const [hhRaw, mmRaw] = (cita.hora || '00:00').split(':');
  const hh = Number.parseInt(hhRaw ?? '', 10);
  const mm = Number.parseInt(mmRaw ?? '', 10);
  const d = new Date(
    fecha.getFullYear(),
    fecha.getMonth(),
    fecha.getDate(),
    Number.isFinite(hh) ? hh : 0,
    Number.isFinite(mm) ? mm : 0,
    0,
    0
  );
  return esFechaReporteValida(d) ? d : null;
}

export function parseFechaHoraSeguimiento(raw: string | undefined | null): Date | null {
  if (!raw?.trim()) return null;
  const parsed = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'));
  return esFechaReporteValida(parsed) ? parsed : null;
}

export function claveMes(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function estaEnPeriodo(d: Date, inicio: Date, fin: Date): boolean {
  const start = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate(), 0, 0, 0, 0);
  const end = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate(), 23, 59, 59, 999);
  return d >= start && d <= end;
}

export function inicioDelDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

export function finDelDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}
