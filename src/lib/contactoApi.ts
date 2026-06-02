import { fetchApi, mensajeErrorApi } from '@/lib/clientFetch';
import type { ApoderadoCatalogoItem } from '@/lib/catalogoApoderado';

/** Valores enum del backend (`contacto.vinculo`). */
export const VINCULOS_CONTACTO = [
  'padre',
  'madre',
  'tutor',
  'apoderado',
  'conyuge',
  'hermano',
  'otro',
] as const;

export type VinculoContacto = (typeof VINCULOS_CONTACTO)[number];

const ETIQUETAS_VINCULO: Record<VinculoContacto, string> = {
  padre: 'Padre',
  madre: 'Madre',
  tutor: 'Tutor',
  apoderado: 'Apoderado',
  conyuge: 'Cónyuge',
  hermano: 'Hermano/a',
  otro: 'Otro',
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function normalizarVinculo(raw: string): VinculoContacto {
  const v = str(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (VINCULOS_CONTACTO.includes(v as VinculoContacto)) return v as VinculoContacto;
  if (v.includes('padre')) return 'padre';
  if (v.includes('madre')) return 'madre';
  if (v.includes('tutor')) return 'tutor';
  if (v.includes('apoder')) return 'apoderado';
  if (v.includes('conyug') || v.includes('espos')) return 'conyuge';
  if (v.includes('herman')) return 'hermano';
  return 'otro';
}

export function etiquetaVinculo(vinculo: string): string {
  const n = normalizarVinculo(vinculo);
  return ETIQUETAS_VINCULO[n] ?? vinculo;
}

export function etiquetaApoderadoContacto(nombre: string, vinculo: string): string {
  const n = str(nombre);
  if (!n) return '';
  const v = str(vinculo);
  return v ? `${n} · ${etiquetaVinculo(v)}` : n;
}

function filasContacto(raw: unknown): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.data)) return filasContacto(o.data);
  }
  return [];
}

export function apoderadosDesdeContactoApi(raw: unknown): ApoderadoCatalogoItem[] {
  const out: ApoderadoCatalogoItem[] = [];
  for (const row of filasContacto(raw)) {
    const nombre = str(
      row.nombre_completo ?? row.nombreCompleto ?? row.nombre ?? row.apoderado
    );
    if (!nombre) continue;
    const vinculo = normalizarVinculo(str(row.vinculo ?? row.parentesco));
    const idContacto = str(row.id ?? row.contacto_id);
    const tipoId = Number(row.tipo_documento_id ?? row.tipoDocumentoId);
    const nroDoc = str(row.nro_doc ?? row.nroDoc ?? row.dni);
    const celular = str(row.celular_emergencia ?? row.celularEmergencia ?? row.celular);
    out.push({
      id: idContacto || nombre.toLowerCase().replace(/\s+/g, '-'),
      nombre,
      parentesco: vinculo,
      vinculo,
      ...(Number.isFinite(tipoId) && tipoId > 0 ? { tipoDocumentoId: tipoId } : {}),
      ...(nroDoc ? { nroDoc } : {}),
      ...(idContacto ? { contactoId: idContacto } : {}),
      ...(celular ? { celular } : {}),
      origen: 'registro',
    });
  }
  return out;
}

/** Busca el primer apoderado/contacto por documento del paciente. */
export async function obtenerApoderadoPorDocumento(
  nroDoc: string
): Promise<ApoderadoCatalogoItem | null> {
  const doc = String(nroDoc ?? '').replace(/\D/g, '').trim();
  if (!doc) return null;
  try {
    const res = await fetchApi('/api/contacto', { method: 'GET' });
    if (!res.ok) return null;
    const json = await res.json().catch(() => []);
    const items = apoderadosDesdeContactoApi(json);
    const exacto = items.find((i) => String(i.nroDoc ?? '').replace(/\D/g, '') === doc);
    return exacto ?? null;
  } catch {
    return null;
  }
}

export type GuardarContactoInput = {
  nombreCompleto: string;
  vinculo: string;
  celularEmergencia: string;
  tipoDocumentoId: number;
  nroDoc: string;
  contactoId?: string;
};

export function buildContactoPostBody(input: GuardarContactoInput): Record<string, unknown> {
  return {
    tipo_documento_id: input.tipoDocumentoId,
    nro_doc: input.nroDoc.replace(/\D/g, '').slice(0, 15) || input.nroDoc.trim(),
    nombre_completo: input.nombreCompleto.trim(),
    vinculo: normalizarVinculo(input.vinculo),
    celular_emergencia: input.celularEmergencia.replace(/\D/g, '').slice(0, 15),
  };
}

export async function guardarContactoApoderado(
  input: GuardarContactoInput
): Promise<{ ok: boolean; message?: string; contactoId?: string; skipped?: boolean }> {
  const nombre = input.nombreCompleto.trim();
  const vinculo = normalizarVinculo(input.vinculo);
  const celular = input.celularEmergencia.replace(/\D/g, '');
  if (!nombre) {
    return { ok: false, message: 'Indique el nombre del apoderado.' };
  }
  if (!vinculo) {
    return { ok: false, message: 'Seleccione el vínculo del apoderado.' };
  }
  if (!celular || celular.length < 9) {
    return { ok: false, message: 'Indique un celular de emergencia válido (mín. 9 dígitos).' };
  }
  if (!input.tipoDocumentoId || input.tipoDocumentoId <= 0) {
    return { ok: false, message: 'Tipo de documento del apoderado no definido.' };
  }
  const nroDoc = input.nroDoc.trim().replace(/\D/g, '');
  if (!nroDoc || nroDoc.length < 8) {
    return { ok: true, skipped: true };
  }

  const body = buildContactoPostBody({
    ...input,
    nroDoc,
    celularEmergencia: celular,
  });

  const url = input.contactoId
    ? `/api/contacto/${encodeURIComponent(input.contactoId)}`
    : '/api/contacto';
  const method = input.contactoId ? 'PATCH' : 'POST';

  const res = await fetchApi(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (res.ok) {
    const json = await res.json().catch(() => ({}));
    const id = str((json as Record<string, unknown>)?.id ?? input.contactoId);
    return { ok: true, contactoId: id || undefined };
  }

  const msg = await mensajeErrorApi(res, 'No se pudo guardar el contacto de emergencia.');
  return { ok: false, message: msg };
}
