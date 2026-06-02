/**
 * Medicamentos del paciente vía Nest:
 * - GET/POST `/medicamento/paciente`
 * - DELETE `/medicamento/paciente/registro/{id}` (si el backend lo expone)
 * - GET `/medicamento/{id}` (validar ítem del catálogo)
 */

import { parseCatalogoMedicamentoApi, type CatalogoMedicamentoItem } from '@/lib/catalogoMedicamentoApi';
import { formatBackendErrorMessage } from '@/lib/backendSync';
import type { MedicamentoPacienteItem } from '@/lib/medicamentoPacienteBd';
import {
  buildPayloadMedicamentoPaciente,
  type CamposPrescripcionMedicamento,
} from '@/lib/medicamentoPrescripcion';

const API_CATALOGO = '/api/medicamento';
const API_PACIENTE = '/api/medicamento/paciente';

export type MedicamentoPacienteRegistroApi = {
  id: string;
  paciente_id: string;
  medicamento_id: string;
  dosis?: string | null;
  frecuencia?: string | null;
  observaciones?: string | null;
  activo?: boolean;
  medicamento?: Record<string, unknown>;
};

export type CreateMedicamentoPacientePayload = {
  paciente_id: string;
  medicamento_id: string;
  consulta_id?: string;
  medico_id?: string;
  dosis?: string;
  frecuencia?: string;
  via?: string;
  fecha_inicio?: string;
  fecha_fin?: string;
  observaciones?: string;
  activo?: boolean;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function parseMedicamentosPacienteApi(raw: unknown): MedicamentoPacienteItem[] {
  const rows = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).data)
      ? ((raw as Record<string, unknown>).data as unknown[])
      : [];

  return rows
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
    .map((row) => {
      const medObj =
        row.medicamento && typeof row.medicamento === 'object' && !Array.isArray(row.medicamento)
          ? (row.medicamento as Record<string, unknown>)
          : null;
      const catalogoId = str(row.medicamento_id ?? medObj?.id);
      const nombre = str(
        medObj?.nombre ?? medObj?.nombre_medi ?? row.nombre ?? row.nombre_medi
      );
      return {
        registroId: str(row.id),
        catalogoId,
        nombre: nombre || catalogoId,
        consultaId: str(row.consulta_id ?? row.consultaId) || undefined,
        dosis: str(row.dosis) || undefined,
        frecuencia: str(row.frecuencia) || undefined,
        via: str(row.via) || undefined,
        fechaInicio: str(row.fecha_inicio ?? row.fechaInicio) || undefined,
        fechaFin: str(row.fecha_fin ?? row.fechaFin) || undefined,
        observaciones: str(row.observaciones ?? medObj?.descripcion) || undefined,
      };
    })
    .filter((m) => m.catalogoId || m.nombre);
}

export async function obtenerCatalogoMedicamentoPorId(
  catalogoId: string
): Promise<CatalogoMedicamentoItem | null> {
  const id = catalogoId.trim();
  if (!id) return null;
  const res = await fetch(`${API_CATALOGO}/${encodeURIComponent(id)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  const parsed = parseCatalogoMedicamentoApi(body);
  return parsed[0] ?? null;
}

export async function listarMedicamentosPacienteEnBd(
  pacienteId: string
): Promise<MedicamentoPacienteItem[]> {
  const id = pacienteId.trim();
  if (!id) return [];
  const res = await fetch(`${API_PACIENTE}/${encodeURIComponent(id)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const body = await res.json().catch(() => []);
  return parseMedicamentosPacienteApi(body);
}

export async function registrarMedicamentoPacienteEnBd(
  payload: CreateMedicamentoPacientePayload
): Promise<MedicamentoPacienteItem> {
  const pid = payload.paciente_id.trim();
  if (!pid) {
    throw new Error('paciente_id es obligatorio para registrar el medicamento.');
  }
  const res = await fetch(API_PACIENTE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatBackendErrorMessage(
        body,
        `No se pudo registrar el medicamento del paciente (código ${res.status}).`
      )
    );
  }
  const parsed = parseMedicamentosPacienteApi([body]);
  if (!parsed[0]) {
    throw new Error('El servidor no devolvió el registro de medicamento del paciente.');
  }
  return parsed[0];
}

export async function eliminarRegistroMedicamentoPacienteEnBd(registroId: string): Promise<void> {
  const id = registroId.trim();
  if (!id) return;
  const res = await fetch(`${API_PACIENTE}/registro/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  if (res.ok || res.status === 204) return;
  const body = await res.json().catch(() => ({}));
  throw new Error(
    formatBackendErrorMessage(body, `No se pudo eliminar el registro de medicamento (código ${res.status}).`)
  );
}

export function itemUiToCreatePayload(
  pacienteId: string,
  item: MedicamentoPacienteItem
): CreateMedicamentoPacientePayload {
  return {
    paciente_id: pacienteId.trim(),
    medicamento_id: item.catalogoId.trim(),
    dosis: item.dosis?.trim() || undefined,
    frecuencia: item.frecuencia?.trim() || undefined,
    observaciones: item.observaciones?.trim() || undefined,
    activo: true,
  };
}

/** Sincroniza la lista del formulario con la BD del paciente (reemplazo completo). */
export async function sincronizarMedicamentosPacienteEnBd(
  pacienteId: string,
  medicamentos: MedicamentoPacienteItem[]
): Promise<void> {
  const pid = pacienteId.trim();
  if (!pid) return;

  const actuales = await listarMedicamentosPacienteEnBd(pid);
  for (const row of actuales) {
    if (row.registroId) {
      await eliminarRegistroMedicamentoPacienteEnBd(row.registroId);
    }
  }

  for (const item of medicamentos) {
    const cat = await obtenerCatalogoMedicamentoPorId(item.catalogoId);
    const nombre = cat?.nombre ?? item.nombre;
    await registrarMedicamentoPacienteEnBd(
      itemUiToCreatePayload(pid, { ...item, nombre })
    );
  }
}

/** GET `/medicamento/paciente/{pacienteId}` — listado autoritativo del paciente. */
export async function cargarMedicamentosPacienteDesdeBd(
  pacienteId: string
): Promise<MedicamentoPacienteItem[]> {
  return listarMedicamentosPacienteEnBd(pacienteId);
}

/** Registro ya guardado en Nest (tiene `registroId`). */
export function esMedicamentoPersistidoEnPaciente(item: MedicamentoPacienteItem): boolean {
  return !!item.registroId?.trim();
}

/** Vincula un medicamento del catálogo al paciente y a la consulta (POST /medicamento/paciente). */
export async function registrarMedicamentoDesdeResultado(
  pacienteId: string,
  consultaId: string,
  campos: CamposPrescripcionMedicamento
): Promise<void> {
  if (!campos.medicamentoId.trim() || !pacienteId.trim()) return;
  const payload = buildPayloadMedicamentoPaciente(pacienteId, consultaId, campos);
  await registrarMedicamentoPacienteEnBd(payload);
}

export async function medicamentoPacienteParaConsulta(
  pacienteId: string,
  consultaId: string
): Promise<MedicamentoPacienteItem | null> {
  const hits = await medicamentosPacienteParaConsulta(pacienteId, consultaId);
  return hits[0] ?? null;
}

/** Todos los medicamentos vinculados a una consulta. */
export async function medicamentosPacienteParaConsulta(
  pacienteId: string,
  consultaId: string
): Promise<MedicamentoPacienteItem[]> {
  const cid = consultaId.trim();
  if (!pacienteId.trim() || !cid) return [];
  const lista = await listarMedicamentosPacienteEnBd(pacienteId);
  return lista.filter((m) => m.consultaId === cid);
}
