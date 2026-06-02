/** Ítems genéricos de tablas maestras Nest (terapia, tipo especialista, etc.). */

export type CatalogoMaestroItem = {
  id: string;
  nombre: string;
  codigo: string;
  activo: boolean;
  /** ID de especialidad padre (terapias por especialidad). */
  especialidadId?: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function filasCatalogoMaestro(raw: unknown): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter(
      (x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
    );
  }
  if (typeof raw === 'string') {
    try {
      return filasCatalogoMaestro(JSON.parse(raw) as unknown);
    } catch {
      return [];
    }
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    for (const key of ['value', 'data', 'items', 'terapias', 'catalogo', 'results']) {
      if (Array.isArray(o[key])) return filasCatalogoMaestro(o[key]);
    }
    if (o.data && typeof o.data === 'object' && !Array.isArray(o.data)) {
      return [o.data as Record<string, unknown>];
    }
    return [o];
  }
  return [];
}

function idDe(item: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = item[k];
    if (v != null && String(v).trim()) return String(v).trim();
  }
  return '';
}

export function parseCatalogoMaestro(
  raw: unknown,
  opts?: { idKeys?: string[]; nombreKeys?: string[]; codigoKeys?: string[] }
): CatalogoMaestroItem[] {
  const idKeys = opts?.idKeys ?? ['id', 'id_terapia', 'id_tipo_especialista', 'id_especialidad'];
  const nombreKeys = opts?.nombreKeys ?? [
    'nombre',
    'name',
    'descripcion',
    'description',
    'label',
    'titulo',
  ];
  const codigoKeys = opts?.codigoKeys ?? ['codigo', 'code', 'abreviatura', 'sigla'];

  const vistos = new Set<string>();
  const out: CatalogoMaestroItem[] = [];

  for (const item of filasCatalogoMaestro(raw)) {
    const id = idDe(item, idKeys);
    if (!id || vistos.has(id)) continue;
    vistos.add(id);

    const nombre =
      nombreKeys.map((k) => str(item[k])).find(Boolean) ||
      codigoKeys.map((k) => str(item[k])).find(Boolean) ||
      `Ítem ${id}`;

    const codigo = codigoKeys.map((k) => str(item[k])).find(Boolean) || '';

    const espRaw =
      item.especialidad_id ?? item.especialidadId ?? item.id_especialidad ?? item.especialidad;
    const especialidadId =
      espRaw != null && typeof espRaw === 'object'
        ? idDe(espRaw as Record<string, unknown>, ['id', 'id_especialidad'])
        : str(espRaw);

    const activoRaw = item.activo ?? item.active ?? item.estado;
    const activo =
      activoRaw === undefined || activoRaw === null
        ? true
        : activoRaw === true ||
          activoRaw === 1 ||
          str(activoRaw).toLowerCase() === 'activo' ||
          str(activoRaw).toLowerCase() === 'true';

    out.push({
      id,
      nombre,
      codigo,
      activo,
      ...(especialidadId ? { especialidadId } : {}),
    });
  }

  return out.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export const OPCIONES_MODALIDAD_SESION = [
  { value: 'virtual', label: 'Virtual' },
  { value: 'presencial', label: 'Presencial' },
] as const;

export type ModalidadSesion = (typeof OPCIONES_MODALIDAD_SESION)[number]['value'];

export function etiquetaModalidadSesion(raw: string | undefined): string {
  const v = str(raw).toLowerCase();
  const hit = OPCIONES_MODALIDAD_SESION.find((o) => o.value === v);
  if (hit) return hit.label;
  if (v === 'individual' || v === 'grupal' || v === 'familiar') return 'Presencial';
  return str(raw);
}

export function normalizarModalidadSesion(raw: string | undefined): ModalidadSesion | '' {
  const v = str(raw).toLowerCase();
  if (v === 'virtual') return 'virtual';
  if (v === 'presencial') return 'presencial';
  if (v === 'individual' || v === 'grupal' || v === 'familiar') return 'presencial';
  return '';
}
