import { fetchApi } from '@/lib/clientFetch';
import { formatBackendErrorMessage } from '@/lib/backendSync';
import {
  parseCatalogoMaestro,
  type CatalogoMaestroItem,
} from '@/lib/catalogoTablasMaestras';

export type CrearTerapiaPayload = {
  nombre: string;
  especialidadId: string;
  activo?: boolean;
};

/** POST `/api/tablas-maestras/terapia` — crear terapia específica. */
export async function crearTerapiaEnCatalogo(
  payload: CrearTerapiaPayload
): Promise<CatalogoMaestroItem> {
  const nombre = String(payload.nombre ?? '').trim();
  const especialidadId = String(payload.especialidadId ?? '').trim();
  if (!nombre) throw new Error('Indique el nombre de la terapia.');
  if (!especialidadId) throw new Error('Seleccione primero la especialidad.');

  const res = await fetchApi('/api/tablas-maestras/terapia', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre,
      especialidad_id: especialidadId,
      especialidadId,
      id_especialidad: especialidadId,
      activo: payload.activo !== false,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatBackendErrorMessage(body, `No se pudo crear la terapia (código ${res.status}).`)
    );
  }
  const parsed = parseCatalogoMaestro(body, {
    idKeys: ['id', 'id_terapia', 'terapia_id'],
  });
  if (parsed[0]) {
    return { ...parsed[0], especialidadId };
  }
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const o = body as Record<string, unknown>;
    const id = String(o.id ?? o.id_terapia ?? '').trim();
    if (id) {
      return {
        id,
        nombre,
        codigo: String(o.codigo ?? '').trim(),
        activo: payload.activo !== false,
        especialidadId,
      };
    }
  }
  throw new Error('El servidor no devolvió la terapia creada.');
}
