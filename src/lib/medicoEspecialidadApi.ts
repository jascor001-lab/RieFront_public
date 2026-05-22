/**
 * Especialidades del médico vía Nest:
 * - POST/DELETE `/api/medico/{id}/especialidades/{especialidadId}`
 * - GET `/api/medico/{id}`
 */

import { formatBackendErrorMessage } from '@/lib/backendSync';
import { parseEspecialidadesApi, type EspecialidadItem } from '@/lib/especialidadApi';

const API_MEDICO = '/api/medico';

export type MedicoDetalleApi = Record<string, unknown> & {
  id?: string;
  especialidades?: EspecialidadItem[];
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function especialidadesDesdeMedicoApi(raw: unknown): EspecialidadItem[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const item = raw as Record<string, unknown>;
  const arr = item.especialidades;
  if (Array.isArray(arr)) {
    return parseEspecialidadesApi(arr);
  }
  const una = parseEspecialidadesApi([item.especialidad ?? item]);
  return una;
}

export function nombreEspecialidadPrincipalMedico(raw: unknown): string {
  const list = especialidadesDesdeMedicoApi(raw);
  return list[0]?.nombre ?? '';
}

/** GET `/api/medico/{id}` */
export async function obtenerMedicoPorIdEnApi(medicoId: string): Promise<MedicoDetalleApi | null> {
  const id = medicoId.trim();
  if (!id) return null;
  const res = await fetch(`${API_MEDICO}/${encodeURIComponent(id)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  return body as MedicoDetalleApi;
}

/** POST — asignar especialidad al médico en la BD. */
export async function asignarEspecialidadMedicoEnApi(
  medicoId: string,
  especialidadId: string
): Promise<void> {
  const mid = medicoId.trim();
  const eid = especialidadId.trim();
  if (!mid || !eid) {
    throw new Error('Se requiere el médico y la especialidad del catálogo.');
  }

  const res = await fetch(
    `${API_MEDICO}/${encodeURIComponent(mid)}/especialidades/${encodeURIComponent(eid)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      cache: 'no-store',
    }
  );

  if (res.ok || res.status === 204) return;

  const body = await res.json().catch(() => ({}));
  throw new Error(
    formatBackendErrorMessage(
      body,
      `No se pudo asignar la especialidad al médico (código ${res.status}).`
    )
  );
}

/** DELETE — quitar especialidad del médico. */
export async function quitarEspecialidadMedicoEnApi(
  medicoId: string,
  especialidadId: string
): Promise<void> {
  const mid = medicoId.trim();
  const eid = especialidadId.trim();
  if (!mid || !eid) return;

  const res = await fetch(
    `${API_MEDICO}/${encodeURIComponent(mid)}/especialidades/${encodeURIComponent(eid)}`,
    { method: 'DELETE', cache: 'no-store' }
  );

  if (res.ok || res.status === 204) return;

  const body = await res.json().catch(() => ({}));
  throw new Error(
    formatBackendErrorMessage(
      body,
      `No se pudo quitar la especialidad del médico (código ${res.status}).`
    )
  );
}
