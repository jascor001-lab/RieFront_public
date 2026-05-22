/**
 * Respaldo CIE-10-CM vía NIH Clinical Tables (sin auth).
 * Se usa cuando el microservicio OMS (`BACKEND_ICD_ORIGIN`) no responde.
 */

const NIH_ICD10_URL = 'https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search';
const NIH_ITEMS_PER_PAGE = 10;

/** Términos frecuentes en español → inglés (catálogo NIH en inglés). */
const ES_A_EN: Record<string, string> = {
  corazon: 'heart',
  corazón: 'heart',
  cardiaca: 'cardiac',
  cardiaco: 'cardiac',
  pulmon: 'lung',
  pulmón: 'lung',
  higado: 'liver',
  hígado: 'liver',
  renal: 'kidney',
  riñon: 'kidney',
  riñón: 'kidney',
  diabetes: 'diabetes',
  hipertension: 'hypertension',
  hipertensión: 'hypertension',
  embarazo: 'pregnancy',
  fractura: 'fracture',
  infeccion: 'infection',
  infección: 'infection',
  dolor: 'pain',
  cabeza: 'head',
  estomago: 'stomach',
  estómago: 'stomach',
  colon: 'colon',
};

function normalizarClave(q: string): string {
  return q
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function variantesBusqueda(query: string): string[] {
  const q = query.trim();
  if (!q) return [];
  const out = [q];
  const alias = ES_A_EN[normalizarClave(q)];
  if (alias && alias !== q.toLowerCase()) out.push(alias);
  return [...new Set(out)];
}

type NihRow = [string, string];

function parseNihPayload(raw: unknown): { total: number; rows: NihRow[] } {
  if (!Array.isArray(raw) || raw.length < 4) {
    return { total: 0, rows: [] };
  }
  const total = Number(raw[0] ?? 0);
  const rows = Array.isArray(raw[3]) ? (raw[3] as NihRow[]) : [];
  return { total, rows };
}

async function buscarNihTerm(terms: string, count: number, offset: number): Promise<{
  total: number;
  rows: NihRow[];
}> {
  const params = new URLSearchParams({
    sf: 'code,name',
    terms,
    count: String(count),
    offset: String(offset),
  });
  const res = await fetch(`${NIH_ICD10_URL}?${params}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    throw new Error(`NIH ICD-10 respondió ${res.status}`);
  }
  const raw = await res.json();
  return parseNihPayload(raw);
}

export type IcdSearchPayload = {
  data: { id: string; codigo: string; nombre: string }[];
  meta: {
    total: number;
    currentPage: number;
    itemsPerPage: number;
    totalPages: number;
  };
  source?: 'nih';
};

/** Formato compatible con la API OMS interna (`data` + `meta`). */
export async function buscarIcdNih(query: string, page = 1): Promise<IcdSearchPayload> {
  const q = query.trim();
  const currentPage = Math.max(1, page);
  const offset = (currentPage - 1) * NIH_ITEMS_PER_PAGE;
  const variantes = variantesBusqueda(q);

  let total = 0;
  let rows: NihRow[] = [];

  for (const term of variantes) {
    const hit = await buscarNihTerm(term, NIH_ITEMS_PER_PAGE, offset);
    if (hit.rows.length > 0) {
      total = hit.total;
      rows = hit.rows;
      break;
    }
    if (hit.total > 0 && currentPage === 1) {
      total = hit.total;
    }
  }

  const data = rows.map(([codigo, nombre]) => ({
    id: codigo,
    codigo,
    nombre: String(nombre ?? '').trim() || codigo,
  }));

  const totalPages = Math.max(1, Math.ceil(total / NIH_ITEMS_PER_PAGE) || 1);

  return {
    data,
    meta: {
      total,
      currentPage,
      itemsPerPage: NIH_ITEMS_PER_PAGE,
      totalPages,
    },
    source: 'nih',
  };
}
