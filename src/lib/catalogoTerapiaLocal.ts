/** Ítems de catálogo creados en el cliente cuando el backend no está disponible. */

export type ItemCatalogoLocal = {
  id: string;
  nombre: string;
  especialidadId?: string;
};

const KEY_ESP = 'molrie_especialidades_locales';
const KEY_TER = 'molrie_terapias_locales';

function leer<T>(key: string): T[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function guardar<T>(key: string, items: T[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(items));
}

export function leerEspecialidadesLocales(): ItemCatalogoLocal[] {
  return leer<ItemCatalogoLocal>(KEY_ESP);
}

export function leerTerapiasLocales(especialidadId?: string): ItemCatalogoLocal[] {
  const id = String(especialidadId ?? '').trim();
  const all = leer<ItemCatalogoLocal>(KEY_TER);
  if (!id) return all;
  return all.filter((t) => t.especialidadId === id);
}

export function agregarEspecialidadLocal(nombre: string): ItemCatalogoLocal {
  const item: ItemCatalogoLocal = {
    id: `local-esp-${Date.now()}`,
    nombre: nombre.trim(),
  };
  const next = [...leerEspecialidadesLocales(), item];
  guardar(KEY_ESP, next);
  return item;
}

export function agregarTerapiaLocal(
  nombre: string,
  especialidadId: string
): ItemCatalogoLocal {
  const item: ItemCatalogoLocal = {
    id: `local-ter-${Date.now()}`,
    nombre: nombre.trim(),
    especialidadId: especialidadId.trim(),
  };
  const next = [...leer<ItemCatalogoLocal>(KEY_TER), item];
  guardar(KEY_TER, next);
  return item;
}
