/** Listado unificado de pacientes (misma fuente que la pestaña Pacientes). */

import type { HistoriaClinica } from '@/store/useHistoriasStore';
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

type FilaAdmision = Record<string, unknown>;
type FilaPaciente = Record<string, unknown>;

/** Construye lista ordenada por nombre (admisión + paciente API + historias). */
export function buildPacientesRegistradosList(
  admisionByDni: Record<string, FilaAdmision>,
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
  Object.keys(admisionByDni).forEach(addDni);
  Object.keys(pacienteByDni).forEach(addDni);
  historias.forEach((h) => {
    const d = normalizarDniPaciente(h.dni);
    if (d) addDni(d);
  });

  const items: PacienteRegistradoItem[] = [];

  for (let i = 0; i < dnis.length; i++) {
    const dniNorm = dnis[i];
    const adm = admisionByDni[dniNorm];
    const pac = pacienteByDni[dniNorm];
    const historia = historias.find((h) => normalizarDniPaciente(h.dni) === dniNorm);

    const nombreDesdePaciente = [pac?.nombre, pac?.paterno, pac?.materno]
      .map((x) => str(x))
      .filter(Boolean)
      .join(' ');
    const nombreDesdeAdm = [
      adm?.name ?? adm?.nombre,
      adm?.lastname ?? adm?.apellido_paterno,
      adm?.apellido_materno,
    ]
      .map((x) => str(x))
      .filter(Boolean)
      .join(' ');

    const nombreFinal = normalizarNombreCompleto(
      nombreDesdePaciente ||
        nombreDesdeAdm ||
        str(historia?.paciente) ||
        `Paciente ${dniNorm}`
    );
    const partes = splitNombreCompleto(nombreFinal);
    const tipoDocumento =
      extraerCodigoTipoDocDeRow(pac) ||
      extraerCodigoTipoDocDeRow(adm) ||
      str(historia?.tipoDocumento).toUpperCase() ||
      'DNI';
    const dniDisplay =
      str(pac?.numero_documento ?? pac?.dni) ||
      str(adm?.numero_documento ?? adm?.dni) ||
      str(historia?.dni) ||
      dniNorm;
    const backendId =
      normalizarIdPaciente(pac?.id) ||
      normalizarIdPaciente(adm?.paciente_id ?? adm?.id_paciente) ||
      null;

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
        (pac ?? adm) as Record<string, unknown>,
        tiposDocumento
      ),
    });
  }

  return items.sort((a, b) =>
    a.nombreCompleto.localeCompare(b.nombreCompleto, 'es', { sensitivity: 'base' })
  );
}

/** Carga mapas admisión y paciente desde el backend (GET). */
export async function fetchMapasPacientesBackend(): Promise<{
  admisionByDni: Record<string, FilaAdmision>;
  pacienteByDni: Record<string, FilaPaciente>;
}> {
  const admisionByDni: Record<string, FilaAdmision> = {};
  const pacienteByDni: Record<string, FilaPaciente> = {};

  try {
    const [admRes, pacRes] = await Promise.all([
      fetch('/api/admision', { method: 'GET', cache: 'no-store' }),
      fetch('/api/paciente', { method: 'GET', cache: 'no-store' }),
    ]);

    if (admRes.ok) {
      const body = await admRes.json().catch(() => []);
      const rows = Array.isArray(body)
        ? body.filter((x): x is FilaAdmision => !!x && typeof x === 'object')
        : filasDesdeRespuestaListado(body);
      for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i];
        const dni = normalizarDniPaciente(row.dni ?? row.numero_documento);
        if (!dni || admisionByDni[dni]) continue;
        admisionByDni[dni] = row;
      }
    }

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

  return { admisionByDni, pacienteByDni };
}

export function etiquetaPacienteRegistrado(p: PacienteRegistradoItem): string {
  return `${p.nombreCompleto} · ${p.tipoDocumento} ${p.dni}`;
}
