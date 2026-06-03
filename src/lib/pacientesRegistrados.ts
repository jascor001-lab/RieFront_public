/** Listado unificado de pacientes (misma fuente que la pestaña Pacientes). */

import { fetchApi } from '@/lib/clientFetch';
import type { HistoriaClinica } from '@/store/useHistoriasStore';
import { useBackendReachabilityStore } from '@/store/useBackendReachabilityStore';
import {
  extraerCodigoTipoDocDeRow,
  extraerTipoDocIdDeRow,
  filasDesdeRespuestaListado,
  normalizarIdPaciente,
  type TipoDocumentoItem,
} from '@/lib/tipoDocumento';

export type PacienteRegistradoItem = {
  /** Clave estable (DNI normalizado). */
  key: string;
  backendId: string | null;
  nombreCompleto: string;
  nombres: string;
  apellidos: string;
  dni: string;
  dniNorm: string;
  tipoDocumento: string;
  tipoDocumentoId: number | null;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function normalizarDniPaciente(raw: unknown): string {
  return str(raw).replace(/\D/g, '');
}

function splitNombreCompleto(nombre: string): { nombres: string; apellidos: string } {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { nombres: 'Paciente', apellidos: '' };
  if (parts.length <= 2) {
    return { nombres: parts[0], apellidos: parts.slice(1).join(' ') };
  }
  return {
    nombres: parts.slice(0, -2).join(' ') || parts[0],
    apellidos: parts.slice(-2).join(' '),
  };
}

function normalizarNombreCompleto(raw: string): string {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    const last = out[out.length - 1];
    if (last && last.toLowerCase() === part.toLowerCase()) continue;
    out.push(part);
  }
  return out.join(' ');
}

function resolverTipoDocumentoId(
  codigo: string,
  row: Record<string, unknown> | undefined,
  tiposDocumento: TipoDocumentoItem[]
): number | null {
  const desdeRow = row ? extraerTipoDocIdDeRow(row) : null;
  if (desdeRow) return desdeRow;
  const cod = codigo.trim().toUpperCase();
  const tipo = tiposDocumento.find((t) => t.codigo === cod);
  return tipo?.id ?? null;
}

type FilaPaciente = Record<string, unknown>;

/** Construye lista ordenada por nombre (paciente API + historias). */
export function buildPacientesRegistradosList(
  pacienteByDni: Record<string, FilaPaciente>,
  historias: HistoriaClinica[],
  tiposDocumento: TipoDocumentoItem[] = []
): PacienteRegistradoItem[] {
  const dnis: string[] = [];
  const seen = new Set<string>();
  const addDni = (raw: string) => {
    if (!raw || seen.has(raw)) return;
    seen.add(raw);
    dnis.push(raw);
  };
  Object.keys(pacienteByDni).forEach(addDni);
  historias.forEach((h) => {
    const d = normalizarDniPaciente(h.dni);
    if (d) addDni(d);
  });

  const items: PacienteRegistradoItem[] = [];

  for (let i = 0; i < dnis.length; i++) {
    const dniNorm = dnis[i];
    const pac = pacienteByDni[dniNorm];
    const historia = historias.find((h) => normalizarDniPaciente(h.dni) === dniNorm);

    const nombreDesdePaciente = [pac?.nombre, pac?.paterno, pac?.materno]
      .map((x) => str(x))
      .filter(Boolean)
      .join(' ');

    const nombreFinal = normalizarNombreCompleto(
      nombreDesdePaciente || str(historia?.paciente) || `Paciente ${dniNorm}`
    );
    const partes = splitNombreCompleto(nombreFinal);
    const tipoDocumento =
      extraerCodigoTipoDocDeRow(pac) ||
      str(historia?.tipoDocumento).toUpperCase() ||
      'DNI';
    const dniDisplay =
      str(pac?.numero_documento ?? pac?.dni) || str(historia?.dni) || dniNorm;
    const backendId = normalizarIdPaciente(pac?.id) || null;

    items.push({
      key: dniNorm,
      backendId,
      nombreCompleto: nombreFinal,
      nombres: partes.nombres,
      apellidos: partes.apellidos,
      dni: dniDisplay,
      dniNorm,
      tipoDocumento,
      tipoDocumentoId: resolverTipoDocumentoId(
        tipoDocumento,
        pac as Record<string, unknown>,
        tiposDocumento
      ),
    });
  }

  return items.sort((a, b) =>
    a.nombreCompleto.localeCompare(b.nombreCompleto, 'es', { sensitivity: 'base' })
  );
}

/** Carga mapa de pacientes desde el backend (GET /api/paciente). */
export async function fetchMapasPacientesBackend(): Promise<{
  pacienteByDni: Record<string, FilaPaciente>;
}> {
  const pacienteByDni: Record<string, FilaPaciente> = {};

  if (useBackendReachabilityStore.getState().debeOmitirFetch()) {
    return { pacienteByDni };
  }

  try {
    const pacRes = await fetchApi('/api/paciente', { method: 'GET' });
    if (pacRes.ok) {
      const body = await pacRes.json().catch(() => []);
      for (const row of filasDesdeRespuestaListado(body)) {
        const dni = normalizarDniPaciente(row.numero_documento ?? row.dni);
        if (!dni || pacienteByDni[dni]) continue;
        pacienteByDni[dni] = row as FilaPaciente;
      }
    }
  } catch {
    /* vacío */
  }

  return { pacienteByDni };
}

export function etiquetaPacienteRegistrado(p: PacienteRegistradoItem): string {
  return `${p.nombreCompleto} · ${p.tipoDocumento} ${p.dni}`;
}
