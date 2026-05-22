/** Búsqueda CIE (OMS) — proxy Next `/api/icd/search`. */

export type IcdEnfermedadItem = {
  id: string;
  nombre: string;
  codigo: string;
};

export type IcdSearchMeta = {
  total: number;
  currentPage: number;
  itemsPerPage: number;
  totalPages: number;
};

export type IcdSearchResult = {
  items: IcdEnfermedadItem[];
  meta: IcdSearchMeta;
};

const API_ICD_SEARCH = '/api/icd/search';

/** Texto de procedencia para la UI (letras verdes, como otros catálogos). */
export const ICD_FUENTE_OMS = 'API OMS — Clasificación Internacional de Enfermedades (CIE)';

export type IcdCampoDestino = 'consulta' | 'resultado';

export function etiquetaFuenteIcd(destino: IcdCampoDestino): string {
  if (destino === 'consulta') {
    return `${ICD_FUENTE_OMS}..`;
  }
  return `${ICD_FUENTE_OMS}..`;
}

/** Quita etiquetas HTML del campo `nombre` de la API OMS. */
export function limpiarNombreIcd(html: string): string {
  return String(html ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseMeta(raw: unknown): IcdSearchMeta {
  const m =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const total = Number(m.total ?? 0);
  const currentPage = Math.max(1, Number(m.currentPage ?? m.current_page ?? 1));
  const itemsPerPage = Math.max(1, Number(m.itemsPerPage ?? m.items_per_page ?? 10));
  const totalPages = Math.max(
    1,
    Number(m.totalPages ?? m.total_pages ?? (Math.ceil(total / itemsPerPage) || 1))
  );
  return { total, currentPage, itemsPerPage, totalPages };
}

function parseItem(row: Record<string, unknown>): IcdEnfermedadItem | null {
  const codigo = String(row.codigo ?? row.code ?? '').trim();
  const nombreRaw = String(row.nombre ?? row.name ?? row.title ?? '').trim();
  const nombre = limpiarNombreIcd(nombreRaw);
  if (!codigo && !nombre) return null;
  const id = String(row.id ?? codigo).trim() || codigo;
  return { id, codigo: codigo || id, nombre: nombre || codigo };
}

export function parseIcdSearchResponse(raw: unknown): IcdSearchResult {
  if (!raw || typeof raw !== 'object') {
    return {
      items: [],
      meta: { total: 0, currentPage: 1, itemsPerPage: 10, totalPages: 1 },
    };
  }
  const o = raw as Record<string, unknown>;
  const filas = Array.isArray(o.data)
    ? o.data
    : Array.isArray(o.items)
      ? o.items
      : Array.isArray(o.results)
        ? o.results
        : [];
  const items = filas
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
    .map(parseItem)
    .filter((x): x is IcdEnfermedadItem => x != null);
  return { items, meta: parseMeta(o.meta) };
}

export function etiquetaIcdItem(item: IcdEnfermedadItem): string {
  if (item.nombre && item.codigo) return `${item.codigo} — ${item.nombre}`;
  return item.nombre || item.codigo;
}

/** Resuelve nombre legible si solo hay código guardado en BD. */
export async function buscarIcdPorCodigo(codigo: string): Promise<IcdEnfermedadItem | null> {
  const c = codigo.trim();
  if (!c) return null;
  const res = await buscarEnfermedadesIcd(c, 1);
  const exacto = res.items.find((i) => i.codigo === c);
  return exacto ?? res.items[0] ?? null;
}

export async function buscarEnfermedadesIcd(
  query: string,
  page = 1
): Promise<IcdSearchResult> {
  const q = query.trim();
  if (q.length < 2) {
    return {
      items: [],
      meta: { total: 0, currentPage: 1, itemsPerPage: 10, totalPages: 1 },
    };
  }
  const params = new URLSearchParams({ q, page: String(Math.max(1, page)) });
  const res = await fetch(`${API_ICD_SEARCH}?${params}`, { method: 'GET', cache: 'no-store' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      body && typeof body === 'object' && 'message' in body
        ? String((body as { message: unknown }).message)
        : `No se pudo buscar CIE-10 (${res.status})`;
    throw new Error(msg);
  }
  return parseIcdSearchResponse(body);
}
