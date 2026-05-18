/**
 * Fuente única de Citas para Dashboard, Citas y Alertas.
 * Cuando el backend exponga `/citas`, aquí se cambia por un fetch + store.
 */

export type CitaEstado = 'Confirmada' | 'Pendiente' | 'Cancelada' | 'Completada';

export type Cita = {
  id: number;
  paciente: string;
  dni: string;
  areaClinica: string;
  fecha: string; // dd/mm/yyyy
  hora: string; // HH:mm
  estado: CitaEstado;
  terapeuta: string;
  notas: string;
};

/** Fecha de hoy en hora Perú (sin desfase por zona horaria del navegador). */
export function fechaHoyPeru(): Date {
  const iso = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Devuelve dd/mm/yyyy local de hoy en Perú. */
export function fechaHoyPeruStr(): string {
  const d = fechaHoyPeru();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** Parser tolerante a dd/mm/yyyy. */
export function parseFechaDDMMYYYY(s: string): Date | null {
  if (!s) return null;
  const parts = s.trim().split('/');
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts.map((p) => Number.parseInt(p, 10));
  if (!dd || !mm || !yyyy) return null;
  const d = new Date(yyyy, mm - 1, dd);
  return Number.isFinite(d.getTime()) ? d : null;
}

/** Diferencia en días entre `fecha` (parseada) y `desde` (a las 00:00). */
export function diasHasta(fecha: Date, desde: Date = fechaHoyPeru()): number {
  const ms = fecha.getTime() - desde.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

/** Construye unos datos demo con base en hoy para que el dashboard nunca quede vacío. */
function generarCitasDemo(): Cita[] {
  const base = fechaHoyPeru();
  const toStr = (offsetDias: number) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDias);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  };
  return [
    { id: 1, paciente: 'Luciana Díaz García', dni: '65325466', areaClinica: 'Neurología', fecha: toStr(0), hora: '08:00', estado: 'Confirmada', terapeuta: 'Andrea Molinelli', notas: 'Control clínico semanal' },
    { id: 2, paciente: 'Carlos Mendoza Ruiz', dni: '71234567', areaClinica: 'Medicina Interna', fecha: toStr(0), hora: '09:00', estado: 'Confirmada', terapeuta: 'María Fernanda', notas: 'Evaluación inicial clínica' },
    { id: 3, paciente: 'Ana Torres Vega', dni: '72345678', areaClinica: 'Pediatría', fecha: toStr(0), hora: '10:00', estado: 'Pendiente', terapeuta: 'Patricia Sánchez', notas: 'Evaluación integral inicial' },
    { id: 4, paciente: 'Diego Ramírez Luna', dni: '60123456', areaClinica: 'Psiquiatría', fecha: toStr(0), hora: '11:00', estado: 'Completada', terapeuta: 'Andrea Molinelli', notas: 'Control de evolución clínica' },
    { id: 5, paciente: 'Valentina Flores Díaz', dni: '70987654', areaClinica: 'Cardiología', fecha: toStr(1), hora: '08:30', estado: 'Confirmada', terapeuta: 'María Fernanda', notas: 'Seguimiento de signos clínicos' },
    { id: 6, paciente: 'Mateo García Pérez', dni: '73456789', areaClinica: 'Reumatología', fecha: toStr(2), hora: '09:30', estado: 'Pendiente', terapeuta: 'Patricia Sánchez', notas: 'Valoración de dolor crónico' },
    { id: 7, paciente: 'Isabella López Cruz', dni: '64567890', areaClinica: 'Dermatología', fecha: toStr(3), hora: '10:30', estado: 'Confirmada', terapeuta: 'Andrea Molinelli', notas: 'Control dermatológico' },
    { id: 8, paciente: 'Santiago Quispe Rojas', dni: '74567890', areaClinica: 'Neumología', fecha: toStr(5), hora: '08:00', estado: 'Pendiente', terapeuta: 'María Fernanda', notas: 'Evaluación respiratoria' },
    { id: 9, paciente: 'Luciana Díaz García', dni: '65325466', areaClinica: 'Neurología', fecha: toStr(7), hora: '08:00', estado: 'Confirmada', terapeuta: 'Andrea Molinelli', notas: 'Control clínico programado' },
    { id: 10, paciente: 'Ana Torres Vega', dni: '72345678', areaClinica: 'Pediatría', fecha: toStr(-1), hora: '10:00', estado: 'Completada', terapeuta: 'Patricia Sánchez', notas: 'Control previo' },
  ];
}

export const citasData: Cita[] = generarCitasDemo();
