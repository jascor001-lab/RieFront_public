/** Catálogo Nest `POST/GET /catalogo-alergia`. */

export type CatalogoAlergiaItem = {
  id: string;
  /** Código Nest (ej. NONE = sin alergias). */
  codigo?: string;
  /** Tipo o categoría de alergia (ej. Alimentaria, Medicamentosa). */
  tipo: string;
  nombre: string;
  descripcion: string;
  activo: boolean;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function idDe(item: Record<string, unknown>): string {
  const raw = item.id ?? item.id_catalogo_alergia ?? item.catalogo_alergia_id;
  if (raw == null || raw === '') return '';
  return String(raw);
}

function tipoDe(item: Record<string, unknown>): string {
  return str(
    item.tipo ??
      item.tipo_alergia ??
      item.tipoAlergia ??
      item.categoria ??
      item.clasificacion
  );
}

function nombreDe(item: Record<string, unknown>): string {
  return str(item.nombre ?? item.name ?? item.descripcion ?? item.label);
}

export function esRespuestaStubCatalogoAlergia(body: unknown): boolean {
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
      const parsed = JSON.parse(raw) as unknown;
      return filasDesdePayload(parsed);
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

export function parseCatalogoAlergiaApi(raw: unknown): CatalogoAlergiaItem[] {
  if (esRespuestaStubCatalogoAlergia(raw)) return [];

  const seen = new Set<string>();
  const items: CatalogoAlergiaItem[] = [];

  for (const row of filasDesdePayload(raw)) {
    const id = idDe(row);
    const tipo = tipoDe(row) || nombreDe(row);
    const nombre = nombreDe(row) || tipo;
    if (!tipo && !nombre) continue;

    const key = id || `${tipo}::${nombre}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const codigo = str(row.codigo ?? row.code);
    items.push({
      id: id || key,
      ...(codigo ? { codigo } : {}),
      tipo: tipo || nombre,
      nombre: nombre || tipo,
      descripcion: str(row.descripcion ?? row.detalle),
      activo: row.activo !== false && row.activo !== 0 && row.estado !== 'INACTIVO',
    });
  }

  return items
    .filter((x) => x.activo && (x.tipo || x.nombre))
    .sort((a, b) => a.tipo.localeCompare(b.tipo, 'es') || a.nombre.localeCompare(b.nombre, 'es'));
}

export function etiquetaTipoAlergia(item: CatalogoAlergiaItem): string {
  if (item.tipo && item.nombre && item.tipo !== item.nombre) {
    return `${item.tipo} — ${item.nombre}`;
  }
  return item.tipo || item.nombre;
}
