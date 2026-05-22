/**

 * Alergias del paciente vía Nest:

 * - GET/POST `/api/paciente/{id}/alergias`

 * - DELETE `/api/paciente/alergias/{alergiaRegistroId}`

 * - GET `/catalogo-alergia/{id}` (catálogo maestro)

 */



import {

  esCatalogoSinAlergias,

  itemPacienteSinAlergias,

} from '@/lib/catalogoAlergiaSinAlergias';

import { parseCatalogoAlergiaApi, type CatalogoAlergiaItem } from '@/lib/catalogoAlergiaApi';

import { formatBackendErrorMessage } from '@/lib/backendSync';

import {

  ESTADOS_CLINICOS_ALERGIA,

  SEVERIDADES_ALERGIA,

  type AlergiaPacienteItem,

  type EstadoClinicoAlergia,

  type SeveridadAlergia,

} from '@/lib/alergiaPacienteBd';



const API_CATALOGO = '/api/catalogo-alergia';



function apiAlergiasPaciente(pacienteId: string): string {

  return `/api/paciente/${encodeURIComponent(pacienteId.trim())}/alergias`;

}



function apiEliminarAlergiaRegistro(registroId: string): string {

  return `/api/paciente/alergias/${encodeURIComponent(registroId.trim())}`;

}



export type AlergiaPacienteRegistroApi = {

  id: string;

  paciente_id: string;

  alergia_id: string;

  reaccion?: string | null;

  severidad?: string;

  fecha_deteccion?: string | null;

  activo?: boolean;

  observaciones?: string | null;

  alergia?: Record<string, unknown>;

};



export type CreateAlergiaPacientePayload = {

  paciente_id: string;

  alergia_id: string;

  reaccion?: string;

  severidad: 'leve' | 'moderada' | 'grave';

  fecha_deteccion?: string;

  observaciones?: string;

  activo?: boolean;

};



function str(v: unknown): string {

  return String(v ?? '').trim();

}



export function severidadUiToApi(sev: SeveridadAlergia): 'leve' | 'moderada' | 'grave' {

  const m: Record<SeveridadAlergia, 'leve' | 'moderada' | 'grave'> = {

    Leve: 'leve',

    Moderada: 'moderada',

    Grave: 'grave',

  };

  return m[sev] ?? 'leve';

}



export function severidadApiToUi(raw: unknown): SeveridadAlergia {

  const s = str(raw).toLowerCase();

  if (s === 'grave') return 'Grave';

  if (s === 'moderada' || s === 'moderado') return 'Moderada';

  return 'Leve';

}



export function estadoClinicoDesdeActivoApi(activo: unknown): EstadoClinicoAlergia {

  if (activo === false || activo === 0) return 'Inactiva';

  return 'Activa';

}



export function activoDesdeEstadoClinicoUi(estado: EstadoClinicoAlergia): boolean {

  return estado === 'Activa';

}



function extractFilasAlergiasPaciente(raw: unknown): unknown[] {

  if (!raw) return [];

  if (Array.isArray(raw)) return raw;

  if (typeof raw !== 'object') return [];

  const o = raw as Record<string, unknown>;

  for (const key of ['data', 'value', 'alergias', 'items', 'results']) {

    if (Array.isArray(o[key])) return o[key] as unknown[];

  }

  return [];

}



export function parseAlergiasPacienteApi(raw: unknown): AlergiaPacienteItem[] {

  const rows = extractFilasAlergiasPaciente(raw);



  return rows

    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))

    .map((row) => {

      const alergiaObj =

        row.alergia && typeof row.alergia === 'object' && !Array.isArray(row.alergia)

          ? (row.alergia as Record<string, unknown>)

          : null;

      const catalogoId = str(row.alergia_id ?? alergiaObj?.id);

      const nombre = str(alergiaObj?.nombre ?? row.nombre);

      const sev = severidadApiToUi(row.severidad ?? alergiaObj?.tipo);

      const est = estadoClinicoDesdeActivoApi(row.activo);

      return {

        registroId: str(row.id),

        catalogoId,

        nombre: nombre || catalogoId,

        severidad: SEVERIDADES_ALERGIA.includes(sev) ? sev : 'Leve',

        estadoClinico: ESTADOS_CLINICOS_ALERGIA.includes(est) ? est : 'Activa',

        observaciones: str(row.observaciones ?? alergiaObj?.descripcion),

        reaccion: str(row.reaccion) || undefined,

      };

    })

    .filter((a) => a.catalogoId || a.nombre);

}



export function alergiasPacienteDesdeRegistros(

  items: AlergiaPacienteItem[]

): { alergias: AlergiaPacienteItem[]; sinAlergias: boolean } {

  const sinAlergias = items.some(esCatalogoSinAlergias);

  if (sinAlergias) {

    const none = items.find(esCatalogoSinAlergias);

    return {

      sinAlergias: true,

      alergias: [

        none

          ? itemPacienteSinAlergias({

              id: none.catalogoId,

              tipo: 'leve',

              nombre: none.nombre,

              descripcion: none.observaciones,

              activo: true,

            })

          : itemPacienteSinAlergias(),

      ],

    };

  }

  return { sinAlergias: false, alergias: items.filter((a) => !esCatalogoSinAlergias(a)) };

}



export async function obtenerCatalogoAlergiaPorId(

  catalogoId: string

): Promise<CatalogoAlergiaItem | null> {

  const id = catalogoId.trim();

  if (!id) return null;

  const res = await fetch(`${API_CATALOGO}/${encodeURIComponent(id)}`, {

    method: 'GET',

    cache: 'no-store',

  });

  if (!res.ok) return null;

  const body = await res.json().catch(() => null);

  const parsed = parseCatalogoAlergiaApi(body);

  return parsed[0] ?? null;

}



/** GET `/api/paciente/{pacienteId}/alergias` */

export async function listarAlergiasPacienteEnBd(pacienteId: string): Promise<AlergiaPacienteItem[]> {

  const id = pacienteId.trim();

  if (!id) return [];

  const res = await fetch(apiAlergiasPaciente(id), {

    method: 'GET',

    cache: 'no-store',

  });

  if (!res.ok) return [];

  const body = await res.json().catch(() => []);

  return parseAlergiasPacienteApi(body);

}



function bodyPostAlergia(payload: CreateAlergiaPacientePayload): Record<string, unknown> {

  const out: Record<string, unknown> = {

    paciente_id: payload.paciente_id.trim(),

    alergia_id: payload.alergia_id.trim(),

    severidad: payload.severidad,

    activo: payload.activo ?? true,

  };

  if (payload.observaciones) out.observaciones = payload.observaciones;

  if (payload.reaccion) out.reaccion = payload.reaccion;

  if (payload.fecha_deteccion) out.fecha_deteccion = payload.fecha_deteccion;

  return out;

}



/** POST `/api/paciente/{pacienteId}/alergias` */

export async function registrarAlergiaPacienteEnBd(

  payload: CreateAlergiaPacientePayload

): Promise<AlergiaPacienteItem> {

  const pid = payload.paciente_id.trim();

  if (!pid) {

    throw new Error('paciente_id es obligatorio para registrar la alergia.');

  }

  if (!payload.alergia_id.trim()) {

    throw new Error('alergia_id es obligatorio.');

  }

  const res = await fetch(apiAlergiasPaciente(pid), {

    method: 'POST',

    headers: { 'Content-Type': 'application/json' },

    body: JSON.stringify(bodyPostAlergia(payload)),

  });

  const body = await res.json().catch(() => ({}));

  if (!res.ok) {

    throw new Error(

      formatBackendErrorMessage(body, `No se pudo registrar la alergia del paciente (código ${res.status}).`)

    );

  }

  const parsed = parseAlergiasPacienteApi([body]);

  if (!parsed[0]) {

    throw new Error('El servidor no devolvió el registro de alergia del paciente.');

  }

  return parsed[0];

}



/** DELETE `/api/paciente/alergias/{alergiaRegistroId}` */

export async function eliminarRegistroAlergiaPacienteEnBd(registroId: string): Promise<void> {

  const id = registroId.trim();

  if (!id) return;

  const res = await fetch(apiEliminarAlergiaRegistro(id), {

    method: 'DELETE',

    cache: 'no-store',

  });

  if (res.ok || res.status === 204) return;

  const body = await res.json().catch(() => ({}));

  throw new Error(

    formatBackendErrorMessage(body, `No se pudo eliminar el registro de alergia (código ${res.status}).`)

  );

}



export function itemUiToCreatePayload(

  pacienteId: string,

  item: AlergiaPacienteItem

): CreateAlergiaPacientePayload {

  return {

    paciente_id: pacienteId.trim(),

    alergia_id: item.catalogoId.trim(),

    severidad: severidadUiToApi(item.severidad),

    observaciones: item.observaciones.trim() || undefined,

    reaccion: item.reaccion?.trim() || undefined,

    activo: activoDesdeEstadoClinicoUi(item.estadoClinico),

  };

}



function esErrorAlergiaDuplicadaOInterno(msg: string): boolean {
  const m = msg.toLowerCase();
  return (
    m.includes('internal server error') ||
    m.includes('ya está') ||
    m.includes('ya existe') ||
    m.includes('duplicate') ||
    m.includes('unique constraint')
  );
}

/** Registra alergías nuevas en `POST /api/paciente/{id}/alergias`. Devuelve avisos no bloqueantes. */
export async function registrarAlergiasPendientesEnBd(
  pacienteId: string,
  alergias: AlergiaPacienteItem[],
  sinAlergias: boolean
): Promise<string | null> {
  const pid = pacienteId.trim();
  if (!pid) return null;

  const avisos: string[] = [];
  const actuales = await listarAlergiasPacienteEnBd(pid);
  const idsEnBd = new Set(actuales.map((a) => a.catalogoId.trim().toLowerCase()));

  const registrarSiFalta = async (item: AlergiaPacienteItem) => {
    const catId = item.catalogoId.trim().toLowerCase();
    if (!catId) {
      avisos.push(`No se pudo registrar una alergia: falta el ID del catálogo.`);
      return;
    }
    if (idsEnBd.has(catId)) return;
    try {
      await registrarAlergiaPacienteEnBd(
        itemUiToCreatePayload(pid, {
          ...item,
          nombre: item.nombre.trim() || item.catalogoId,
        })
      );
      idsEnBd.add(catId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (esErrorAlergiaDuplicadaOInterno(msg)) {
        avisos.push(`La alergia "${item.nombre}" ya está registrada en el paciente.`);
        idsEnBd.add(catId);
        return;
      }
      avisos.push(`No se registró "${item.nombre}" en el paciente: ${msg}`);
    }
  };

  if (sinAlergias) {
    if (!actuales.some(esCatalogoSinAlergias)) {
      const none = alergias.find(esCatalogoSinAlergias) ?? itemPacienteSinAlergias();
      await registrarSiFalta(none);
    }
    return avisos.length ? avisos.join(' ') : null;
  }

  const pendientes = alergias.filter(
    (a) => !esCatalogoSinAlergias(a) && !a.registroId?.trim()
  );
  for (const item of pendientes) {
    await registrarSiFalta(item);
  }
  return avisos.length ? avisos.join(' ') : null;
}

/** @deprecated Usar registrarAlergiasPendientesEnBd. */
export async function sincronizarAlergiasPacienteEnBd(
  pacienteId: string,
  alergias: AlergiaPacienteItem[],
  sinAlergias: boolean
): Promise<void> {
  return registrarAlergiasPendientesEnBd(pacienteId, alergias, sinAlergias);
}



/** GET alergias del paciente en Nest. */

export async function cargarAlergiasPacienteDesdeBd(pacienteId: string): Promise<{

  alergias: AlergiaPacienteItem[];

  sinAlergias: boolean;

}> {

  const items = await listarAlergiasPacienteEnBd(pacienteId);

  return alergiasPacienteDesdeRegistros(items);

}



/** Registro ya guardado en Nest (tiene `registroId`). */

export function esAlergiaPersistidaEnPaciente(item: AlergiaPacienteItem): boolean {

  return !!item.registroId?.trim();

}


