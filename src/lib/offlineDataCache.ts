import type { HistoriaClinica, SeguimientoClinico } from '@/store/useHistoriasStore';
import type { Cita } from '@/data/citasMock';
import type { Medico } from '@/store/useMedicosStore';

const KEYS = {
  historias: 'molrie_cache_historias',
  seguimientos: 'molrie_cache_seguimientos',
  citas: 'molrie_cache_citas',
  medicos: 'molrie_cache_medicos',
} as const;

function leerJson<T>(key: string): T | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function guardarJson(key: string, data: unknown): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    /* cuota o modo privado */
  }
}

export function guardarCacheHistorias(historias: HistoriaClinica[], seguimientos: SeguimientoClinico[]) {
  guardarJson(KEYS.historias, historias);
  guardarJson(KEYS.seguimientos, seguimientos);
}

export function guardarCacheCitas(citas: Cita[]) {
  guardarJson(KEYS.citas, citas);
}

export function guardarCacheMedicos(medicos: Medico[]) {
  guardarJson(KEYS.medicos, medicos);
}

export function leerCacheHistorias(): {
  historias: HistoriaClinica[];
  seguimientos: SeguimientoClinico[];
} | null {
  const historias = leerJson<HistoriaClinica[]>(KEYS.historias);
  const seguimientos = leerJson<SeguimientoClinico[]>(KEYS.seguimientos);
  if (!historias?.length && !seguimientos?.length) return null;
  return {
    historias: Array.isArray(historias) ? historias : [],
    seguimientos: Array.isArray(seguimientos) ? seguimientos : [],
  };
}

export function leerCacheCitas(): Cita[] | null {
  const citas = leerJson<Cita[]>(KEYS.citas);
  return Array.isArray(citas) && citas.length > 0 ? citas : null;
}

export function leerCacheMedicos(): Medico[] | null {
  const medicos = leerJson<Medico[]>(KEYS.medicos);
  return Array.isArray(medicos) && medicos.length > 0 ? medicos : null;
}

/** Restaura datos en memoria si los stores están vacíos (backend apagado). */
export function hidratarStoresDesdeCache(opts: {
  historias: HistoriaClinica[];
  seguimientos: SeguimientoClinico[];
  citas: Cita[];
  medicos: Medico[];
  setHistorias: (h: HistoriaClinica[]) => void;
  setSeguimientos: (s: SeguimientoClinico[]) => void;
  setCitas: (c: Cita[]) => void;
  setMedicos: (m: Medico[]) => void;
}): boolean {
  let aplicado = false;
  const cacheHc = leerCacheHistorias();
  if (opts.historias.length === 0 && cacheHc?.historias.length) {
    opts.setHistorias(cacheHc.historias);
    aplicado = true;
  }
  if (opts.seguimientos.length === 0 && cacheHc?.seguimientos.length) {
    opts.setSeguimientos(cacheHc.seguimientos);
    aplicado = true;
  }
  const cacheCitas = leerCacheCitas();
  if (opts.citas.length === 0 && cacheCitas?.length) {
    opts.setCitas(cacheCitas);
    aplicado = true;
  }
  const cacheMed = leerCacheMedicos();
  if (opts.medicos.length === 0 && cacheMed?.length) {
    opts.setMedicos(cacheMed);
    aplicado = true;
  }
  return aplicado;
}
