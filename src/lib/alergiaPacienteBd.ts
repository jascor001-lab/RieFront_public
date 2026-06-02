/** Registro de alergias del paciente en la consulta (persistido en `medic_adminis_antes`). */

import type { CatalogoAlergiaItem } from '@/lib/catalogoAlergiaApi';
import {
  esCatalogoSinAlergias,
  itemPacienteSinAlergias,
} from '@/lib/catalogoAlergiaSinAlergias';

export const SEVERIDADES_ALERGIA = ['Leve', 'Moderada', 'Grave'] as const;
export type SeveridadAlergia = (typeof SEVERIDADES_ALERGIA)[number];

export const ESTADOS_CLINICOS_ALERGIA = ['Activa', 'Inactiva', 'Resuelta'] as const;
export type EstadoClinicoAlergia = (typeof ESTADOS_CLINICOS_ALERGIA)[number];

export type AlergiaPacienteItem = {
  /** UUID del registro en `/catalogo-alergia/paciente` (para DELETE). */
  registroId?: string;
  /** ID del catálogo Nest (`alergia_id`). */
  catalogoId: string;
  nombre: string;
  severidad: SeveridadAlergia;
  estadoClinico: EstadoClinicoAlergia;
  observaciones: string;
  reaccion?: string;
};

const PREFIJO_ALERGIAS = '__ALERGIAS__=';
export const LINEA_SIN_ALERGIAS = '__SIN_ALERGIAS__=true';

export function alergiaPacienteVacia(): AlergiaPacienteItem {
  return {
    catalogoId: '',
    nombre: '',
    severidad: 'Leve',
    estadoClinico: 'Activa',
    observaciones: '',
  };
}

/** Texto para resumen clínico (paso 2): prioriza alergias reales sobre la marca «sin alergias». */
export function textoResumenAlergias(
  alergias: AlergiaPacienteItem[] | undefined,
  sinAlergias?: boolean
): string {
  const reales = (alergias ?? []).filter((a) => !esCatalogoSinAlergias(a));
  if (reales.length > 0) {
    return reales
      .map((a) => {
        const nombre = a.nombre.trim() || a.catalogoId;
        const extras: string[] = [];
        if (a.severidad && a.severidad !== 'Leve') extras.push(a.severidad);
        if (a.estadoClinico && a.estadoClinico !== 'Activa') extras.push(a.estadoClinico);
        return extras.length ? `${nombre} (${extras.join(' · ')})` : nombre;
      })
      .join('; ');
  }
  if (sinAlergias) return 'No presenta alergias';
  return '—';
}

/** Prioriza lo elegido en la consulta actual; BD solo si el formulario no trae alergias reales. */
export function fusionarAlergiasConsulta(
  form: { alergias?: AlergiaPacienteItem[]; sinAlergias?: boolean },
  desdeBd: { alergias: AlergiaPacienteItem[]; sinAlergias: boolean }
): { alergias: AlergiaPacienteItem[]; sinAlergias: boolean } {
  const realesForm = (form.alergias ?? []).filter((a) => !esCatalogoSinAlergias(a));
  const realesBd = desdeBd.alergias.filter((a) => !esCatalogoSinAlergias(a));

  if (realesForm.length > 0) {
    return { alergias: realesForm, sinAlergias: false };
  }
  if (realesBd.length > 0) {
    return { alergias: realesBd, sinAlergias: false };
  }
  if (form.sinAlergias || desdeBd.sinAlergias) {
    const marcador =
      (form.alergias ?? []).find(esCatalogoSinAlergias) ??
      desdeBd.alergias.find(esCatalogoSinAlergias);
    return {
      alergias: marcador ? [marcador] : [],
      sinAlergias: true,
    };
  }
  return { alergias: [], sinAlergias: false };
}

export function validarAlergiasPaciente(
  alergias: AlergiaPacienteItem[],
  catalogo: CatalogoAlergiaItem[],
  sinAlergias = false
): string | null {
  if (sinAlergias) {
    const otras = alergias.filter((a) => !esCatalogoSinAlergias(a));
    if (otras.length > 0) {
      return 'Si marcó "No tiene alergias", no debe agregar otras alergias a la lista.';
    }
    if (alergias.length === 0) return null;
    if (alergias.length === 1 && esCatalogoSinAlergias(alergias[0])) return null;
    return 'Solo debe figurar el ítem del catálogo "No presento alergias".';
  }
  if (alergias.some(esCatalogoSinAlergias)) {
    return 'El ítem "No presento alergias" solo se usa al marcar "No tiene alergias".';
  }
  const idsUsados = new Set<string>();
  const catalogoIds = new Set(catalogo.map((c) => c.id));

  for (let i = 0; i < alergias.length; i++) {
    const a = alergias[i];
    const n = i + 1;
    const id = String(a.catalogoId ?? '').trim();
    const nombre = String(a.nombre ?? '').trim();

    if (!id || !nombre) {
      return `Alergia #${n}: seleccione un ítem del catálogo antes de agregar.`;
    }
    if (catalogo.length > 0 && !catalogoIds.has(id)) {
      return `Alergia #${n}: "${nombre}" no está en el catálogo activo.`;
    }
    if (!SEVERIDADES_ALERGIA.includes(a.severidad)) {
      return `Alergia #${n}: severidad inválida.`;
    }
    if (!ESTADOS_CLINICOS_ALERGIA.includes(a.estadoClinico)) {
      return `Alergia #${n}: estado clínico inválido.`;
    }
    if (idsUsados.has(id)) {
      return `La alergia "${nombre}" ya está registrada en la lista.`;
    }
    idsUsados.add(id);
  }
  return null;
}

export function serializarSinAlergiasParaConsulta(sinAlergias: boolean): string | null {
  return sinAlergias ? LINEA_SIN_ALERGIAS : null;
}

export function serializarAlergiasParaConsulta(alergias: AlergiaPacienteItem[]): string | null {
  const limpias = alergias
    .filter((a) => a.catalogoId.trim() && a.nombre.trim())
    .map((a) => ({
      catalogoId: a.catalogoId.trim(),
      nombre: a.nombre.trim(),
      severidad: a.severidad,
      estadoClinico: a.estadoClinico,
      observaciones: a.observaciones.trim(),
    }));
  if (limpias.length === 0) return null;
  return `${PREFIJO_ALERGIAS}${JSON.stringify(limpias)}`;
}

export function parsearAlergiasDesdeConsulta(meds: string[]): {
  alergias: AlergiaPacienteItem[];
  medicamentosLines: string[];
  sinAlergias: boolean;
} {
  const alergias: AlergiaPacienteItem[] = [];
  const medicamentosLines: string[] = [];
  let sinAlergias = false;

  for (const line of meds) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (
      trimmed === LINEA_SIN_ALERGIAS ||
      /^__SIN_ALERGIAS__\s*=\s*true$/i.test(trimmed) ||
      /^Sin alergias:\s*(s[ií]|true|1)/i.test(trimmed)
    ) {
      sinAlergias = true;
      continue;
    }

    if (trimmed.startsWith(PREFIJO_ALERGIAS)) {
      try {
        const json = trimmed.slice(PREFIJO_ALERGIAS.length);
        const arr = JSON.parse(json) as unknown;
        if (Array.isArray(arr)) {
          for (const raw of arr) {
            if (!raw || typeof raw !== 'object') continue;
            const o = raw as Record<string, unknown>;
            const catalogoId = String(o.catalogoId ?? o.id ?? '').trim();
            const nombre = String(o.nombre ?? '').trim();
            if (!catalogoId && !nombre) continue;
            const sev = String(o.severidad ?? 'Leve');
            const est = String(o.estadoClinico ?? o.estado ?? 'Activa');
            const item: AlergiaPacienteItem = {
              catalogoId: catalogoId || nombre.toLowerCase(),
              nombre: nombre || catalogoId,
              severidad: SEVERIDADES_ALERGIA.includes(sev as SeveridadAlergia)
                ? (sev as SeveridadAlergia)
                : 'Leve',
              estadoClinico: ESTADOS_CLINICOS_ALERGIA.includes(est as EstadoClinicoAlergia)
                ? (est as EstadoClinicoAlergia)
                : 'Activa',
              observaciones: String(o.observaciones ?? '').trim(),
            };
            if (esCatalogoSinAlergias(item)) {
              sinAlergias = true;
              alergias.length = 0;
              alergias.push(itemPacienteSinAlergias());
            } else {
              alergias.push(item);
            }
          }
        }
      } catch {
        /* ignorar JSON corrupto */
      }
      continue;
    }

    const mTipo = trimmed.match(/^Tipo de alergia:\s*(.+)$/i);
    if (mTipo && alergias.length === 0) {
      const nombre = mTipo[1].trim();
      alergias.push({
        catalogoId: nombre.toLowerCase().replace(/\s+/g, '-'),
        nombre,
        severidad: 'Leve',
        estadoClinico: 'Activa',
        observaciones: '',
      });
      continue;
    }

    medicamentosLines.push(line);
  }

  let resultado: AlergiaPacienteItem[];
  if (sinAlergias) {
    const sinItem = alergias.find(esCatalogoSinAlergias);
    resultado = [
      itemPacienteSinAlergias(
        sinItem
          ? {
              id: sinItem.catalogoId,
              tipo: 'leve',
              nombre: sinItem.nombre,
              descripcion: sinItem.observaciones,
              activo: true,
            }
          : undefined
      ),
    ];
  } else {
    resultado = alergias.filter((a) => !esCatalogoSinAlergias(a));
  }

  return { alergias: resultado, medicamentosLines, sinAlergias };
}
