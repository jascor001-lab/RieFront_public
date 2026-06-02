/** Catálogo Nest `/especialidad` — proxy Next `/api/especialidad`. */

import { formatBackendErrorMessage } from '@/lib/backendSync';

const API_ESPECIALIDAD = '/api/especialidad';

export type EspecialidadItem = {
  /** UUID Nest o id numérico legacy (como string). */
  id: string;
  nombre: string;
  codigo: string;
  activo: boolean;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function normalizarTextoEsp(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function esRespuestaStubEspecialidad(body: unknown): boolean {
  if (typeof body === 'string') {
    return /this action/i.test(body) || body.length < 80;
  }
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const msg = str((body as Record<string, unknown>).message);
    if (/this action/i.test(msg)) return true;
  }
  return false;
}

function filasDesdePayload(raw: unknown): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x));
  }
  if (typeof raw === 'string') {
    try {
      return filasDesdePayload(JSON.parse(raw) as unknown);
    } catch {
      return [];
    }
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.value)) return filasDesdePayload(o.value);
    if (Array.isArray(o.data)) return filasDesdePayload(o.data);
    if (Array.isArray(o.items)) return filasDesdePayload(o.items);
    if (Array.isArray(o.especialidades)) return filasDesdePayload(o.especialidades);
    if (Array.isArray(o.catalogo)) return filasDesdePayload(o.catalogo);
    if (Array.isArray(o.results)) return filasDesdePayload(o.results);
    if (o.data && typeof o.data === 'object' && !Array.isArray(o.data)) {
      return [o.data as Record<string, unknown>];
    }
    return [o];
  }
  return [];
}

function idDe(item: Record<string, unknown>): string {
  const raw =
    item.id ??
    item.id_especialidad ??
    item.especialidad_id ??
    item.especialidadId;
  if (raw == null || raw === '') return '';
  return String(raw).trim();
}

export function especialidadIdValido(id: unknown): boolean {
  const s = String(id ?? '').trim();
  if (!s) return false;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return true;
  const n = Number(s);
  return Number.isFinite(n) && n > 0;
}

export function especialidadIdParaApi(id: unknown): string {
  const s = String(id ?? '').trim();
  const m = s.match(/^ref-(\d+)$/i);
  return m ? m[1] : s;
}

/** Solo IDs numéricos del catálogo Nest se guardan en medico_especialidad. */
export function especialidadIdAsignableEnBd(id: unknown): boolean {
  const s = especialidadIdParaApi(id);
  return /^\d+$/.test(s);
}

export function parseEspecialidadesApi(raw: unknown): EspecialidadItem[] {
  if (esRespuestaStubEspecialidad(raw)) return [];

  const seen = new Set<string>();
  const items: EspecialidadItem[] = [];

  for (const item of filasDesdePayload(raw)) {
    const id = idDe(item);
    const nombre = str(item.nombre ?? item.name ?? item.descripcion ?? item.label);
    if (!id || !nombre) continue;

    if (seen.has(id)) continue;
    seen.add(id);

    items.push({
      id,
      nombre,
      codigo: str(item.codigo ?? item.code),
      activo: item.activo !== false && item.activo !== 0 && item.estado !== 'INACTIVO',
    });
  }

  return items
    .filter((e) => e.id && e.nombre)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Médico activo cuya especialidad (texto libre) coincide con el catálogo. */
export function filtrarEspecialidades(
  items: EspecialidadItem[],
  query: string
): EspecialidadItem[] {
  const q = normalizarTextoEsp(query);
  if (!q) return items;
  return items.filter((e) => {
    const nombre = normalizarTextoEsp(e.nombre);
    const codigo = normalizarTextoEsp(e.codigo);
    return nombre.includes(q) || codigo.includes(q) || nombre.startsWith(q);
  });
}

export type CrearEspecialidadPayload = {
  nombre: string;
  codigo?: string;
  activo?: boolean;
};

/** POST `/especialidad` — crear especialidad en catálogo Nest. */
export async function crearEspecialidadEnCatalogo(
  payload: CrearEspecialidadPayload
): Promise<EspecialidadItem> {
  const nombre = str(payload.nombre);
  if (!nombre) throw new Error('Indique el nombre de la especialidad.');
  const codigo =
    str(payload.codigo) ||
    nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 24)
      .toUpperCase() ||
    'ESP';

  const res = await fetch(API_ESPECIALIDAD, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre,
      codigo,
      activo: payload.activo !== false,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatBackendErrorMessage(body, `No se pudo crear la especialidad (código ${res.status}).`)
    );
  }
  const parsed = parseEspecialidadesApi(body);
  if (parsed[0]) return parsed[0];

  const id = idDe(
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {}
  );
  if (id) {
    return { id, nombre, codigo, activo: payload.activo !== false };
  }
  throw new Error('El servidor no devolvió la especialidad creada.');
}

/** GET `/especialidad/{id}` — validar ítem del catálogo. */
export async function obtenerEspecialidadPorId(id: string): Promise<EspecialidadItem | null> {
  const raw = String(id ?? '').trim();
  if (!raw) return null;
  const res = await fetch(`${API_ESPECIALIDAD}/${encodeURIComponent(raw)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  const parsed = parseEspecialidadesApi(body);
  return parsed[0] ?? null;
}

export type UpdateEspecialidadPayload = {
  nombre?: string;
  codigo?: string;
  activo?: boolean;
};

/** PATCH `/especialidad/{id}` — actualizar especialidad. */
export async function actualizarEspecialidadEnBd(
  id: string,
  payload: UpdateEspecialidadPayload
): Promise<EspecialidadItem> {
  const raw = String(id ?? '').trim();
  if (!raw) throw new Error('ID de especialidad requerido.');
  const res = await fetch(`${API_ESPECIALIDAD}/${encodeURIComponent(raw)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatBackendErrorMessage(body, `No se pudo actualizar la especialidad (código ${res.status}).`)
    );
  }
  const parsed = parseEspecialidadesApi(body);
  if (!parsed[0]) {
    throw new Error('El servidor no devolvió la especialidad actualizada.');
  }
  return parsed[0];
}

/** DELETE `/especialidad/{id}` — eliminar especialidad. */
export async function eliminarEspecialidadEnBd(id: string): Promise<void> {
  const raw = String(id ?? '').trim();
  if (!raw) return;
  const res = await fetch(`${API_ESPECIALIDAD}/${encodeURIComponent(raw)}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  if (res.ok || res.status === 204) return;
  const body = await res.json().catch(() => ({}));
  throw new Error(
    formatBackendErrorMessage(body, `No se pudo eliminar la especialidad (código ${res.status}).`)
  );
}

/** IDs numéricos únicos listos para CreateMedicoDto (`especialidades: number[]`). */
export function especialidadesNumericasParaNest(ids: unknown[]): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const raw of ids) {
    const s = especialidadIdParaApi(raw);
    if (!especialidadIdAsignableEnBd(s)) continue;
    const n = Number(s);
    if (!seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out.sort((a, b) => a - b);
}

/** Extrae IDs del array Nest (`especialidades` como objetos o números). */
export function especialidadesIdsDesdeRegistro(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const x of raw) {
    let id = '';
    if (typeof x === 'number' && Number.isFinite(x) && x > 0) {
      id = String(Math.trunc(x));
    } else if (typeof x === 'string') {
      id = especialidadIdParaApi(x);
    } else if (x && typeof x === 'object' && !Array.isArray(x)) {
      id = especialidadIdParaApi((x as Record<string, unknown>).id);
    }
    if (!id || !especialidadIdAsignableEnBd(id) || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

export function nombresEspecialidadesDesdeRegistro(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const nombres: string[] = [];
  for (const x of raw) {
    if (x && typeof x === 'object' && !Array.isArray(x)) {
      const nombre = str((x as Record<string, unknown>).nombre);
      if (nombre) nombres.push(nombre);
    }
  }
  return nombres;
}

/** Detecta texto como "1, 3, 6" (solo IDs separados por coma). */
export function parseIdsDesdeTextoEspecialidad(texto: string): string[] {
  const t = str(texto);
  if (!t || t === '—') return [];
  const partes = t.split(/[,;|/]+/).map((p) => p.trim()).filter(Boolean);
  if (partes.length === 0) return [];
  if (partes.every((p) => /^\d+$/.test(p))) return partes;
  return [];
}

export function esTextoSoloIdsEspecialidad(texto: string): boolean {
  return parseIdsDesdeTextoEspecialidad(texto).length > 0;
}

export function nombresEspecialidadPorIds(
  ids: string[],
  catalogo: EspecialidadItem[]
): string[] {
  const porId = new Map(
    catalogo.map((e) => [especialidadIdParaApi(e.id), e.nombre] as const)
  );
  const nombres: string[] = [];
  const seen = new Set<string>();
  for (const rawId of ids) {
    const id = especialidadIdParaApi(rawId);
    const nombre = porId.get(id);
    if (!nombre || seen.has(nombre)) continue;
    seen.add(nombre);
    nombres.push(nombre);
  }
  return nombres;
}

export type EspecialidadesVisualesMedico = {
  ids: string[];
  nombres: string[];
  texto: string;
  multiples: boolean;
};

export function resolverEspecialidadesVisuales(
  medico: { especialidad: string; especialidadesIds?: string[] },
  catalogo: EspecialidadItem[]
): EspecialidadesVisualesMedico {
  let ids =
    medico.especialidadesIds?.filter((id) => especialidadIdAsignableEnBd(id)) ?? [];
  if (ids.length === 0) {
    ids = parseIdsDesdeTextoEspecialidad(medico.especialidad);
  }

  const nombresCat = nombresEspecialidadPorIds(ids, catalogo);
  if (nombresCat.length > 0) {
    return {
      ids,
      nombres: nombresCat,
      texto: nombresCat.join(', '),
      multiples: nombresCat.length > 1,
    };
  }

  const esp = str(medico.especialidad);
  if (esp && esp !== '—' && !esTextoSoloIdsEspecialidad(esp)) {
    const partes = esp
      .split(/[,;|/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      ids,
      nombres: partes,
      texto: esp,
      multiples: partes.length > 1,
    };
  }

  return { ids, nombres: [], texto: '—', multiples: false };
}

export function medicoAtiendeEspecialidad(
  especialidadMedico: string,
  especialidad: EspecialidadItem,
  especialidadesIds?: string[]
): boolean {
  const idCat = especialidadIdParaApi(especialidad.id);
  if (especialidadesIds?.length && idCat) {
    return especialidadesIds.some((id) => especialidadIdParaApi(id) === idCat);
  }
  const m = normalizarTextoEsp(especialidadMedico);
  const nombre = normalizarTextoEsp(especialidad.nombre);
  const codigo = normalizarTextoEsp(especialidad.codigo);
  if (!m || !nombre) return false;
  if (m === nombre || m === codigo) return true;
  if (m.includes(nombre) || nombre.includes(m)) return true;
  if (codigo && (m.includes(codigo) || codigo.includes(m))) return true;
  const partes = m.split(/[,;|/]+/).map((p) => p.trim()).filter(Boolean);
  return partes.some((p) => p === nombre || p === codigo || p.includes(nombre));
}
