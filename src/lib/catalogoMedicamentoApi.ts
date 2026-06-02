/** Catálogo Nest `GET/POST /medicamento`. */

export type CatalogoMedicamentoItem = {
  id: string;
  codigo?: string;
  nombre: string;
  descripcion: string;
  principioActivo?: string;
  activo: boolean;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function idDe(item: Record<string, unknown>): string {
  const raw = item.id ?? item.id_medicamento ?? item.medicamento_id;
  if (raw == null || raw === '') return '';
  return String(raw);
}

function nombreDe(item: Record<string, unknown>): string {
  return str(
    item.nombre ??
      item.nombre_medi ??
      item.nombre_medico ??
      item.name ??
      item.descripcion ??
      item.label
  );
}

export function esRespuestaStubCatalogoMedicamento(body: unknown): boolean {
  if (typeof body === 'string') {
    return /this action/i.test(body) || body.length < 120;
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
    if (Array.isArray(o.catalogo)) return filasDesdePayload(o.catalogo);
    if (o.data && typeof o.data === 'object' && !Array.isArray(o.data)) {
      return [o.data as Record<string, unknown>];
    }
    return [o];
  }
  return [];
}

export function parseCatalogoMedicamentoApi(raw: unknown): CatalogoMedicamentoItem[] {
  if (esRespuestaStubCatalogoMedicamento(raw)) return [];

  const seen = new Set<string>();
  const items: CatalogoMedicamentoItem[] = [];

  for (const row of filasDesdePayload(raw)) {
    const id = idDe(row);
    const nombre = nombreDe(row);
    if (!nombre) continue;

    const key = id || nombre.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const codigo = str(row.codigo ?? row.code);
    items.push({
      id: id || key,
      ...(codigo ? { codigo } : {}),
      nombre,
      descripcion: str(row.descripcion ?? row.detalle),
      principioActivo: str(row.principio_activo ?? row.principioActivo) || undefined,
      activo: row.activo !== false && row.activo !== 0 && row.estado !== 'INACTIVO',
    });
  }

  return items
    .filter((x) => x.activo && x.nombre)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export function etiquetaMedicamento(item: CatalogoMedicamentoItem): string {
  if (item.principioActivo && item.principioActivo !== item.nombre) {
    return `${item.nombre} (${item.principioActivo})`;
  }
  return item.nombre;
}

function normalizarQueryMedicamento(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filtrarMedicamentosCatalogo(
  items: CatalogoMedicamentoItem[],
  query: string
): CatalogoMedicamentoItem[] {
  const q = normalizarQueryMedicamento(query);
  if (!q) return items;
  return items.filter((m) => {
    const blob = [m.nombre, m.codigo ?? '', m.principioActivo ?? '', m.descripcion]
      .join(' ')
      .toLowerCase();
    return normalizarQueryMedicamento(blob).includes(q);
  });
}
