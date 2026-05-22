/**
 * Condiciones médicas del paciente — Nest:
 * GET/POST `/api/paciente/{id}/condiciones`
 * PATCH/DELETE `/api/paciente/condiciones/{condicionId}`
 */

import {
  CONDICION_PACIENTE_DEFAULT,
  OPCIONES_ESTADO_PACIENTE_CONSULTA,
  normalizarCondicionPacienteExpediente,
  normalizarEstadoPacienteConsulta,
  type EstadoPacienteBackend,
} from '@/lib/consultaBd';
import { formatBackendErrorMessage } from '@/lib/backendSync';

export type DominioCondicionBackend =
  | 'CLINICO'
  | 'QUIRURGICO'
  | 'PSIQUIATRICO'
  | 'PREVENTIVO'
  | 'OTRO';

export type EstadoCondicionBackend = 'ACTIVA' | 'RESUELTA' | 'INACTIVA';

export type CondicionPacienteItem = {
  registroId: string;
  pacienteId: string;
  descripcion: string;
  dominio: DominioCondicionBackend;
  estado: EstadoCondicionBackend;
  fechaInicio: string;
  observaciones?: string;
  consultaId?: string;
};

export type CreateCondicionPacientePayload = {
  paciente_id: string;
  dominio: DominioCondicionBackend;
  estado: EstadoCondicionBackend;
  fecha_inicio: string;
  descripcion: string;
  observaciones?: string;
  consulta_id?: string;
};

function apiCondicionesPaciente(pacienteId: string): string {
  return `/api/paciente/${encodeURIComponent(pacienteId.trim())}/condiciones`;
}

function apiCondicionRegistro(condicionId: string): string {
  return `/api/paciente/condiciones/${encodeURIComponent(condicionId.trim())}`;
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fechaHoyIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function descripcionDesdeEstadoPaciente(estado: EstadoPacienteBackend): string {
  return OPCIONES_ESTADO_PACIENTE_CONSULTA.find((o) => o.value === estado)?.label ?? 'Tranquilo';
}

export function estadoPacienteDesdeDescripcion(desc: string): EstadoPacienteBackend {
  const d = desc.toLowerCase();
  if (d.includes('crítico') || d.includes('critico')) return 'CRITICO';
  if (d.includes('alter')) return 'ALTERADO';
  if (d.includes('tranquil')) return 'TRANQUILO';
  if (d.includes('estable')) return 'ESTABLE';
  if (d.includes('observ')) return 'ALTERADO';
  return normalizarEstadoPacienteConsulta(desc);
}

function parseCondicionRow(row: Record<string, unknown>): CondicionPacienteItem | null {
  const registroId = str(row.id);
  const pacienteId = str(row.paciente_id ?? row.pacienteId);
  const descripcion = str(row.descripcion);
  if (!registroId || !pacienteId) return null;
  const dominio = str(row.dominio).toUpperCase() as DominioCondicionBackend;
  const estado = str(row.estado).toUpperCase() as EstadoCondicionBackend;
  return {
    registroId,
    pacienteId,
    descripcion: descripcion || descripcionDesdeEstadoPaciente('ESTABLE'),
    dominio:
      dominio === 'QUIRURGICO' ||
      dominio === 'PSIQUIATRICO' ||
      dominio === 'PREVENTIVO' ||
      dominio === 'OTRO'
        ? dominio
        : 'CLINICO',
    estado: estado === 'RESUELTA' || estado === 'INACTIVA' ? estado : 'ACTIVA',
    fechaInicio: str(row.fecha_inicio ?? row.fechaInicio) || fechaHoyIso(),
    observaciones: str(row.observaciones) || undefined,
    consultaId: str(row.consulta_id ?? row.consultaId) || undefined,
  };
}

function extractFilas(raw: unknown): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    for (const key of ['data', 'value', 'condiciones', 'items']) {
      if (Array.isArray(o[key])) {
        return (o[key] as unknown[]).filter(
          (x): x is Record<string, unknown> => !!x && typeof x === 'object'
        );
      }
    }
  }
  return [];
}

/** GET condiciones del paciente. */
export async function listarCondicionesPacienteEnBd(
  pacienteId: string
): Promise<CondicionPacienteItem[]> {
  const pid = pacienteId.trim();
  if (!pid) return [];
  const res = await fetch(apiCondicionesPaciente(pid), { method: 'GET', cache: 'no-store' });
  if (!res.ok) return [];
  const body = await res.json().catch(() => []);
  return extractFilas(body)
    .map(parseCondicionRow)
    .filter((x): x is CondicionPacienteItem => x != null);
}

/** Última condición ACTIVA (para preseleccionar el combo de expediente). */
export async function condicionActivaPacienteDesdeBd(pacienteId: string): Promise<{
  descripcion: string;
  condicionRegistroId?: string;
} | null> {
  const items = await listarCondicionesPacienteEnBd(pacienteId);
  const activas = items.filter((c) => c.estado === 'ACTIVA');
  const ultima = activas[activas.length - 1];
  if (!ultima) return null;
  return {
    descripcion: normalizarCondicionPacienteExpediente(ultima.descripcion),
    condicionRegistroId: ultima.registroId,
  };
}

function bodyPostCondicion(payload: CreateCondicionPacientePayload): Record<string, unknown> {
  const out: Record<string, unknown> = {
    paciente_id: payload.paciente_id.trim(),
    dominio: payload.dominio,
    estado: payload.estado,
    fecha_inicio: payload.fecha_inicio,
    descripcion: payload.descripcion.trim(),
  };
  if (payload.observaciones) out.observaciones = payload.observaciones;
  if (payload.consulta_id) out.consulta_id = payload.consulta_id;
  return out;
}

export async function registrarCondicionPacienteEnBd(
  payload: CreateCondicionPacientePayload
): Promise<CondicionPacienteItem> {
  const pid = payload.paciente_id.trim();
  if (!pid) throw new Error('paciente_id es obligatorio para registrar la condición.');

  const res = await fetch(apiCondicionesPaciente(pid), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyPostCondicion(payload)),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatBackendErrorMessage(body, `No se pudo registrar la condición del paciente (código ${res.status}).`)
    );
  }
  const parsed = parseCondicionRow(
    body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  );
  if (!parsed) throw new Error('El servidor no devolvió el registro de condición del paciente.');
  return parsed;
}

function esErrorCondicionDuplicada(msg: string): boolean {
  const m = msg.toLowerCase();
  return (
    m.includes('internal server error') ||
    m.includes('ya existe') ||
    m.includes('duplicate') ||
    m.includes('unique')
  );
}

/** Registra condición clínica del expediente si cambió respecto a la última ACTIVA. */
export async function registrarCondicionPacienteSiCambio(
  pacienteId: string,
  condicionDescripcion: string,
  consultaId?: string | null
): Promise<string | null> {
  const pid = pacienteId.trim();
  if (!pid) return null;

  const descripcionNueva = normalizarCondicionPacienteExpediente(
    condicionDescripcion || CONDICION_PACIENTE_DEFAULT
  );
  const actuales = await listarCondicionesPacienteEnBd(pid);
  const activa = actuales.filter((c) => c.estado === 'ACTIVA').pop();
  if (
    activa &&
    normalizarCondicionPacienteExpediente(activa.descripcion).toLowerCase() ===
      descripcionNueva.toLowerCase()
  ) {
    return null;
  }

  try {
    await registrarCondicionPacienteEnBd({
      paciente_id: pid,
      dominio: 'CLINICO',
      estado: 'ACTIVA',
      fecha_inicio: fechaHoyIso(),
      descripcion: descripcionNueva,
      observaciones: 'Registrado desde seguimiento clínico (1. Consulta)',
      consulta_id: consultaId?.trim() || undefined,
    });
    return null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (esErrorCondicionDuplicada(msg)) return null;
    return msg;
  }
}
