import 'server-only';

import fs from 'fs/promises';
import path from 'path';
import { getBackendMedicoBase } from '@/lib/backendOrigin';
import { filasMedicosDesdePayload } from '@/lib/backendSync';
import { CATALOGO_ESPECIALIDAD_DEFAULT } from '@/lib/catalogoEspecialidadDefault';
import {
  especialidadesIdsDesdeRegistro,
  esTextoSoloIdsEspecialidad,
  nombresEspecialidadPorIds,
  nombresEspecialidadesDesdeRegistro,
  parseIdsDesdeTextoEspecialidad,
} from '@/lib/especialidadApi';

export type MedicoEspecialidadOverlayEntry = {
  especialidad: string;
  especialidadId?: string;
  updatedAt: string;
};

type OverlayMap = Record<string, MedicoEspecialidadOverlayEntry>;

const DATA_DIR = path.join(process.cwd(), 'data');
const FILE_PATH = path.join(DATA_DIR, 'medico-especialidad.json');

function claves(backendId?: string | null, dni?: string | null): string[] {
  const keys: string[] = [];
  const id = String(backendId ?? '').trim();
  const doc = String(dni ?? '').replace(/\D/g, '').trim();
  if (id) keys.push(`id:${id}`);
  if (doc) keys.push(`dni:${doc}`);
  return keys;
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readMap(): Promise<OverlayMap> {
  try {
    const raw = await fs.readFile(FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as OverlayMap;
  } catch {
    return {};
  }
}

async function writeMap(mapa: OverlayMap): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(FILE_PATH, JSON.stringify(mapa, null, 2), 'utf8');
}

export async function guardarEspecialidadOverlay(
  backendId: string | null | undefined,
  dni: string,
  especialidad: string,
  especialidadId?: string
): Promise<void> {
  const esp = especialidad.trim();
  if (!esp) return;

  const entry: MedicoEspecialidadOverlayEntry = {
    especialidad: esp,
    ...(especialidadId?.trim() ? { especialidadId: especialidadId.trim() } : {}),
    updatedAt: new Date().toISOString(),
  };

  const mapa = await readMap();
  for (const key of claves(backendId, dni)) {
    mapa[key] = entry;
  }
  await writeMap(mapa);
}

export async function leerEspecialidadOverlay(
  backendId?: string | null,
  dni?: string | null
): Promise<MedicoEspecialidadOverlayEntry | null> {
  const mapa = await readMap();
  for (const key of claves(backendId, dni)) {
    const hit = mapa[key];
    if (hit?.especialidad?.trim()) return hit;
  }
  return null;
}

function textoEspecialidadLegible(texto: string, ids: string[]): string {
  const t = texto.trim();
  if (esTextoSoloIdsEspecialidad(t)) {
    const resolved = nombresEspecialidadPorIds(
      ids.length > 0 ? ids : parseIdsDesdeTextoEspecialidad(t),
      CATALOGO_ESPECIALIDAD_DEFAULT
    );
    if (resolved.length > 0) return resolved.join(', ');
  }
  return t;
}

function resumenEspecialidadesDe(item: Record<string, unknown>): {
  nombres: string;
  ids: string[];
} | null {
  const ids = especialidadesIdsDesdeRegistro(item.especialidades);
  const nombresArr = nombresEspecialidadesDesdeRegistro(item.especialidades);
  const raw =
    nombresArr.length > 0
      ? nombresArr.join(', ')
      : typeof item.especialidad === 'string'
        ? item.especialidad.trim()
        : '';
  const display = textoEspecialidadLegible(raw, ids);
  if (!display && ids.length === 0) return null;
  return { nombres: display || ids.join(', '), ids };
}

/** GET detalle por médico: trae `especialidades[]` de la tabla de relación en Nest. */
export async function enriquecerMedicosConEspecialidadDesdeNest(
  payload: unknown
): Promise<unknown> {
  const lista = filasMedicosDesdePayload(payload);
  if (lista.length === 0) return payload;

  const base = getBackendMedicoBase();
  const enriquecidos = await Promise.all(
    lista.map(async (item) => {
      const local = resumenEspecialidadesDe(item);
      if (local) {
        return {
          ...item,
          especialidad: local.nombres,
          especialidad_id: local.ids[0],
          especialidades: item.especialidades,
        };
      }

      const id = String(item.id ?? '').trim();
      if (!id) return item;

      try {
        const res = await fetch(`${base}/${encodeURIComponent(id)}`, {
          method: 'GET',
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
          headers: { accept: 'application/json' },
        });
        if (!res.ok) return item;
        const detail = (await res.json()) as Record<string, unknown>;
        const esp = resumenEspecialidadesDe(detail);
        if (!esp) return item;
        return {
          ...item,
          especialidades: detail.especialidades,
          especialidad: esp.nombres,
          especialidad_id: esp.ids[0],
        };
      } catch {
        return item;
      }
    })
  );

  return Array.isArray(payload) ? enriquecidos : { ...(payload as object), value: enriquecidos };
}

/** Fusiona especialidad del overlay si Nest aún no devolvió la relación. */
export async function enriquecerMedicosConEspecialidad(payload: unknown): Promise<unknown> {
  const lista = filasMedicosDesdePayload(payload);
  if (lista.length === 0) return payload;

  const mapa = await readMap();
  if (Object.keys(mapa).length === 0) return payload;

  const merged = lista.map((raw) => {
    const item = { ...raw };
    const esp = resumenEspecialidadesDe(item);
    if (esp) {
      item.especialidad = esp.nombres;
      item.especialidad_id = esp.ids[0];
      return item;
    }

    const overlay =
      mapa[`id:${String(item.id ?? '').trim()}`] ??
      mapa[`dni:${String(item.numero_documento ?? item.dni ?? '').replace(/\D/g, '')}`];
    if (!overlay) return item;

    const ids = overlay.especialidadId ? [overlay.especialidadId] : [];
    const legible = textoEspecialidadLegible(overlay.especialidad, ids);
    return {
      ...item,
      especialidad: legible,
      ...(overlay.especialidadId ? { especialidad_id: overlay.especialidadId } : {}),
    };
  });

  return Array.isArray(payload) ? merged : { ...(payload as object), value: merged };
}