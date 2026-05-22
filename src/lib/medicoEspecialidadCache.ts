/** El API Nest de médicos aún no devuelve `especialidad`; se conserva en localStorage por DNI/UUID. */

const STORAGE_KEY = 'rie_medico_especialidad_v1';

type CacheMap = Record<string, string>;

function leerMapa(): CacheMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: CacheMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      const esp = String(v ?? '').trim();
      if (k && esp) out[k] = esp;
    }
    return out;
  } catch {
    return {};
  }
}

function escribirMapa(mapa: CacheMap): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mapa));
  } catch {
    /* quota / privado */
  }
}

export function clavesMedicoEspecialidad(dni: string, backendId?: string | null): string[] {
  const keys: string[] = [];
  const id = String(backendId ?? '').trim();
  const doc = String(dni ?? '').replace(/\D/g, '').trim();
  if (id) keys.push(`id:${id}`);
  if (doc) keys.push(`dni:${doc}`);
  return keys;
}

export function guardarEspecialidadMedicoCache(
  dni: string,
  especialidad: string,
  backendId?: string | null
): void {
  const esp = especialidad.trim();
  if (!esp) return;
  const mapa = leerMapa();
  for (const key of clavesMedicoEspecialidad(dni, backendId)) {
    mapa[key] = esp;
  }
  escribirMapa(mapa);
}

export function leerEspecialidadMedicoCache(
  dni: string,
  backendId?: string | null
): string | null {
  const mapa = leerMapa();
  for (const key of clavesMedicoEspecialidad(dni, backendId)) {
    const esp = mapa[key];
    if (esp?.trim()) return esp.trim();
  }
  return null;
}
