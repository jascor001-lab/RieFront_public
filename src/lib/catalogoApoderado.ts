import { parseExpedienteJson } from '@/lib/expedienteTerapeutico';
import { etiquetaVinculo, normalizarVinculo } from '@/lib/contactoApi';

export type ApoderadoCatalogoItem = {
  /** Clave estable (nombre normalizado). */
  id: string;
  nombre: string;
  parentesco: string;
  /** Valor enum Nest (`vinculo`). */
  vinculo?: string;
  celular?: string;
  contactoId?: string;
  tipoDocumentoId?: number;
  nroDoc?: string;
  origen: 'registro' | 'expediente' | 'local';
};

const STORAGE_KEY = 'molirie_catalogo_apoderados';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function claveNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function filasDesdeApi(raw: unknown): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.data)) {
      return filasDesdeApi(o.data);
    }
    if (Array.isArray(o.items)) {
      return filasDesdeApi(o.items);
    }
  }
  return [];
}

export function extraerApoderadoDeFila(
  row: Record<string, unknown>,
  origen: ApoderadoCatalogoItem['origen'] = 'registro'
): ApoderadoCatalogoItem | null {
  const nombre = str(
    row.apoderado ??
      row.nombre_apoderado ??
      row.nombreApoderado ??
      row.tutor ??
      row.representante ??
      row.representante_legal
  );
  if (!nombre) return null;

  const parentesco = str(row.parentesco ?? row.parentesco_apoderado ?? row.parentescoApoderado);
  const celular = str(row.celular_apoderado ?? row.telefono_apoderado ?? row.celularApoderado);

  return {
    id: claveNombre(nombre),
    nombre,
    parentesco,
    ...(celular ? { celular } : {}),
    origen,
  };
}

export function mergeCatalogoApoderados(
  fuentes: ApoderadoCatalogoItem[]
): ApoderadoCatalogoItem[] {
  const map = new Map<string, ApoderadoCatalogoItem>();
  for (const item of fuentes) {
    const key = claveNombre(item.nombre);
    if (!key) continue;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      continue;
    }
    map.set(key, {
      ...prev,
      parentesco: prev.parentesco || item.parentesco,
      vinculo: prev.vinculo || item.vinculo,
      celular: prev.celular || item.celular,
      contactoId: prev.contactoId || item.contactoId,
      tipoDocumentoId: prev.tipoDocumentoId || item.tipoDocumentoId,
      nroDoc: prev.nroDoc || item.nroDoc,
      nombre: prev.nombre.length >= item.nombre.length ? prev.nombre : item.nombre,
    });
  }
  return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export function apoderadosDesdeFilasApi(
  raw: unknown,
  origen: ApoderadoCatalogoItem['origen'] = 'registro'
): ApoderadoCatalogoItem[] {
  const out: ApoderadoCatalogoItem[] = [];
  for (const row of filasDesdeApi(raw)) {
    const item = extraerApoderadoDeFila(row, origen);
    if (item) out.push(item);
  }
  return out;
}

export function apoderadosDesdeExpedientesJson(
  expedientes: Array<{ apoderadoNombre: string; apoderadoParentesco: string; celularEmergencia?: string }>
): ApoderadoCatalogoItem[] {
  const out: ApoderadoCatalogoItem[] = [];
  for (const e of expedientes) {
    const nombre = str(e.apoderadoNombre);
    if (!nombre) continue;
    out.push({
      id: claveNombre(nombre),
      nombre,
      parentesco: str(e.apoderadoParentesco),
      ...(str(e.celularEmergencia) ? { celular: str(e.celularEmergencia) } : {}),
      origen: 'expediente',
    });
  }
  return out;
}

export function apoderadosDesdeHistoriasJson(
  historias: Array<{ expedienteJson?: string | null }>
): ApoderadoCatalogoItem[] {
  const datos = historias.map((h) => parseExpedienteJson(h.expedienteJson).datosGenerales);
  return apoderadosDesdeExpedientesJson(datos);
}

export function leerApoderadosLocales(): ApoderadoCatalogoItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is ApoderadoCatalogoItem => !!x && typeof x === 'object')
      .map((x) => ({
        id: claveNombre(String(x.nombre ?? '')),
        nombre: str(x.nombre),
        parentesco: str(x.parentesco),
        celular: str(x.celular) || undefined,
        origen: 'local' as const,
      }))
      .filter((x) => x.nombre);
  } catch {
    return [];
  }
}

export function guardarApoderadoLocal(item: ApoderadoCatalogoItem): void {
  if (typeof window === 'undefined' || !item.nombre.trim()) return;
  const actuales = leerApoderadosLocales();
  const key = claveNombre(item.nombre);
  const sinDup = actuales.filter((a) => claveNombre(a.nombre) !== key);
  const next = [
    ...sinDup,
    {
      ...item,
      id: key,
      origen: 'local' as const,
    },
  ];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* quota */
  }
}

export function filtrarApoderadosCatalogo(
  items: ApoderadoCatalogoItem[],
  query: string
): ApoderadoCatalogoItem[] {
  const q = query
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!q) return items.slice(0, 40);
  return items
    .filter((a) => {
      const blob = `${a.nombre} ${a.parentesco} ${a.celular ?? ''}`.toLowerCase();
      return blob.includes(q);
    })
    .slice(0, 40);
}

export function etiquetaApoderado(item: ApoderadoCatalogoItem): string {
  const v = item.vinculo ?? item.parentesco;
  return v ? `${item.nombre} · ${etiquetaVinculo(v)}` : item.nombre;
}

export function parentescoComoVinculo(parentesco: string): string {
  return normalizarVinculo(parentesco);
}
