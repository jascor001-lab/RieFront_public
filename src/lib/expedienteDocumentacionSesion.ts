import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';

const KEY = 'molrie_expediente_documentacion';

export type ExpedienteDocumentacionSesion = {
  dni: string;
  tipoDocumento?: string;
  tipoDocumentoId?: number;
  consultaId?: string;
  expediente: ExpedienteTerapeutico;
  cieCodigo: string;
  cieNombre: string;
  origen?: 'nueva' | 'standalone';
};

export function guardarExpedienteDocumentacionSesion(data: ExpedienteDocumentacionSesion): void {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.setItem(KEY, JSON.stringify(data));
}

export function leerExpedienteDocumentacionSesion(): ExpedienteDocumentacionSesion | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ExpedienteDocumentacionSesion;
  } catch {
    return null;
  }
}

export function limpiarExpedienteDocumentacionSesion(): void {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.removeItem(KEY);
}
