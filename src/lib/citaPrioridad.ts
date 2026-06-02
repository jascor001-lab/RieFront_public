/** Prioridad de atención en cola de citas. */

export type CitaPrioridad = 'emergencia' | 'urgencia' | 'normal';

export const PRIORIDADES_CITA: CitaPrioridad[] = ['emergencia', 'urgencia', 'normal'];

/** Etiqueta en UI (columna/filtro «Estado»: Alta, Media, Baja). */
export const ETIQUETA_PRIORIDAD: Record<CitaPrioridad, string> = {
  emergencia: 'Alta',
  urgencia: 'Media',
  normal: 'Baja',
};

export const ORDEN_PRIORIDAD: Record<CitaPrioridad, number> = {
  emergencia: 0,
  urgencia: 1,
  normal: 2,
};

export const ESTILO_PRIORIDAD: Record<CitaPrioridad, string> = {
  emergencia: 'bg-red-100 text-red-800 border border-red-200',
  urgencia: 'bg-amber-100 text-amber-900 border border-amber-200',
  normal: 'bg-slate-100 text-slate-700 border border-slate-200',
};

export type CitaPrioridadBackend = 'BAJA' | 'MEDIA' | 'ALTA';

export function prioridadParaBackend(raw: unknown): CitaPrioridadBackend {
  const ui = normalizarPrioridadCita(raw);
  if (ui === 'emergencia') return 'ALTA';
  if (ui === 'urgencia') return 'MEDIA';
  return 'BAJA';
}

export function prioridadDesdeBackend(raw: unknown): CitaPrioridad {
  const s = String(raw ?? '')
    .trim()
    .toUpperCase();
  if (s === 'ALTA' || s === 'HIGH') return 'emergencia';
  if (s === 'MEDIA' || s === 'MEDIUM') return 'urgencia';
  if (s === 'BAJA' || s === 'LOW') return 'normal';
  return normalizarPrioridadCita(raw);
}

export function normalizarPrioridadCita(raw: unknown): CitaPrioridad {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (s === 'emergencia' || s === 'emergency' || s === 'alta') return 'emergencia';
  if (s === 'urgencia' || s === 'urgente' || s === 'urgent' || s === 'media') return 'urgencia';
  if (s === 'baja' || s === 'low') return 'normal';
  return 'normal';
}

export function compararPrioridadCita(a: CitaPrioridad, b: CitaPrioridad): number {
  return ORDEN_PRIORIDAD[a] - ORDEN_PRIORIDAD[b];
}
