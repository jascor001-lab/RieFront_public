import 'server-only';

import { getBackendMedicoBase } from '@/lib/backendOrigin';

export type MedicoEspecialidadProxyResult = {
  ok: boolean;
  status: number;
  body: unknown;
};

function targetsMedicoEspecialidad(medicoId: string, especialidadId: string): string[] {
  const base = getBackendMedicoBase();
  const encMed = encodeURIComponent(medicoId.trim());
  const encEsp = encodeURIComponent(especialidadId.trim());
  const path = `${base}/${encMed}/especialidades/${encEsp}`;
  return [path, `${path}/`];
}

async function proxyMedicoEspecialidad(
  method: 'POST' | 'DELETE',
  medicoId: string,
  especialidadId: string
): Promise<MedicoEspecialidadProxyResult> {
  const mid = medicoId.trim();
  const eid = especialidadId.trim();
  if (!mid || !eid) {
    return { ok: false, status: 400, body: { message: 'medicoId y especialidadId son obligatorios.' } };
  }

  const targets = targetsMedicoEspecialidad(mid, eid);
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de especialidades del médico' };

  for (const target of targets) {
    try {
      const init: RequestInit = {
        method,
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
        headers: { accept: 'application/json', 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({}) : undefined,
      };

      const res = await fetch(target, init);
      const contentType = res.headers.get('content-type') || '';

      if (res.status === 204) {
        return { ok: true, status: 204, body: null };
      }

      const body = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.ok) {
        return { ok: true, status: res.status, body };
      }

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return { ok: false, status: res.status, body };
      }
      lastStatus = res.status;
      lastBody = body;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de especialidades del médico',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return { ok: false, status: lastStatus, body: lastBody };
}

/** POST `/api/medico/{id}/especialidades/{especialidadId}` */
export async function asignarEspecialidadAMedicoEnBackend(
  medicoId: string,
  especialidadId: string
): Promise<MedicoEspecialidadProxyResult> {
  return proxyMedicoEspecialidad('POST', medicoId, especialidadId);
}

/** DELETE `/api/medico/{id}/especialidades/{especialidadId}` */
export async function quitarEspecialidadDeMedicoEnBackend(
  medicoId: string,
  especialidadId: string
): Promise<MedicoEspecialidadProxyResult> {
  return proxyMedicoEspecialidad('DELETE', medicoId, especialidadId);
}
