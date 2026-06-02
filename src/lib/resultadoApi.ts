/**
 * Resultados clínicos (pestaña 2) — Nest `POST/GET /resultado`.
 */

import { extractConsultaPorPacienteId } from '@/lib/consultaBd';
import { listarConsultasPaciente, resolverPacienteIdPorDni } from '@/lib/consultaApi';
import { formatBackendErrorMessage } from '@/lib/backendSync';
import {
  buildResultadoPostPayload,
  parseListaResultadoApi,
  parseResultadoRow,
  validarResultadoSeguimientoParaBd,
  type ResultadoItem,
  type ResultadoSeguimientoInput,
} from '@/lib/resultadoBd';

export type { ResultadoItem, ResultadoSeguimientoInput };
export {
  resultadoSeguimientoVacio,
  resultadoItemAFormulario,
  etiquetaResultadoEnLista,
  etiquetaTipoResultado,
} from '@/lib/resultadoBd';

export type CargarResultadosOpciones = {
  consultaId?: string | null;
  pacienteId?: string | null;
  dni?: string | null;
  tipoDocumentoId?: number | null;
  codigoDoc?: string | null;
};

const API_RESULTADO = '/api/resultado';

async function fetchJson(url: string): Promise<{ ok: boolean; status: number; body: unknown }> {
  const res = await fetch(url, { method: 'GET', cache: 'no-store' });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

function ordenarPorFecha(items: ResultadoItem[]): ResultadoItem[] {
  return [...items].sort((a, b) => {
    const aMs = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
    const bMs = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
    return aMs - bMs;
  });
}

function dedupeResultados(items: ResultadoItem[]): ResultadoItem[] {
  const seen = new Set<string>();
  const out: ResultadoItem[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

/** Solo resultados cuya consulta pertenece al paciente. */
function filtrarPorConsultas(
  items: ResultadoItem[],
  consultaIds: Set<string>
): ResultadoItem[] {
  if (consultaIds.size === 0) return [];
  return items.filter((r) => !!r.consultaId && consultaIds.has(r.consultaId));
}

async function resultadosPorConsultaIds(consultaIds: string[]): Promise<ResultadoItem[]> {
  const ids = [...new Set(consultaIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return [];

  const lotes = await Promise.all(
    ids.map(async (cid) => {
      const res = await fetchJson(`/api/resultado/consulta/${encodeURIComponent(cid)}`);
      if (!res.ok) return [] as ResultadoItem[];
      return parseListaResultadoApi(res.body).filter(
        (r) => !r.consultaId || r.consultaId === cid
      );
    })
  );

  return dedupeResultados(lotes.flat());
}

/** Última consulta del paciente (para vincular `consulta_id` en resultados). */
export async function resolverUltimaConsultaId(
  opts: { pacienteId?: string | null; dni?: string | null }
): Promise<string | null> {
  const pid = opts.pacienteId?.trim() || '';
  if (pid) {
    const res = await fetch(`/api/consulta/paciente/${encodeURIComponent(pid)}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (res.ok) {
      const body = await res.json().catch(() => ({}));
      if (body && typeof body === 'object' && !Array.isArray(body)) {
        const id = String((body as { id?: unknown }).id ?? '').trim();
        if (id) return id;
      }
    }
  }

  const res = await fetch('/api/consulta', { method: 'GET', cache: 'no-store' });
  if (!res.ok || !pid) return null;
  const body = await res.json().catch(() => []);
  const row = extractConsultaPorPacienteId(body, pid);
  return row ? String(row.id ?? '').trim() || null : null;
}

/** Resultados de un paciente — filtrados por sus consultas (nunca listado global sin filtrar). */
export async function listarResultadosPorPaciente(
  opts: CargarResultadosOpciones
): Promise<ResultadoItem[]> {
  let pacienteId = opts.pacienteId?.trim() || '';
  const dni = opts.dni?.trim() || '';

  if (!pacienteId && dni) {
    pacienteId =
      (await resolverPacienteIdPorDni(
        dni,
        opts.tipoDocumentoId ?? undefined,
        opts.codigoDoc ?? 'DNI'
      )) ?? '';
  }

  if (!pacienteId) return [];

  const consultas = await listarConsultasPaciente(pacienteId);
  const consultaIds = consultas.map((c) => c.id).filter(Boolean);
  if (consultaIds.length === 0) return [];

  const consultaIdSet = new Set(consultaIds);

  const porConsulta = await resultadosPorConsultaIds(consultaIds);
  if (porConsulta.length > 0) {
    return ordenarPorFecha(filtrarPorConsultas(porConsulta, consultaIdSet));
  }

  const porPaciente = await fetchJson(
    `/api/resultado/paciente/${encodeURIComponent(pacienteId)}`
  );
  if (porPaciente.ok) {
    const filtrados = filtrarPorConsultas(
      parseListaResultadoApi(porPaciente.body),
      consultaIdSet
    );
    if (filtrados.length > 0) return ordenarPorFecha(filtrados);
  }

  const global = await fetchJson(API_RESULTADO);
  if (!global.ok) return [];

  return ordenarPorFecha(
    filtrarPorConsultas(parseListaResultadoApi(global.body), consultaIdSet)
  );
}

/** Lista resultados de una consulta o del paciente. */
export async function listarResultadosSeguimiento(
  opts: CargarResultadosOpciones
): Promise<ResultadoItem[]> {
  const consultaId = opts.consultaId?.trim() || '';

  if (consultaId) {
    const porConsulta = await fetchJson(
      `/api/resultado/consulta/${encodeURIComponent(consultaId)}`
    );
    if (porConsulta.ok) {
      const lista = parseListaResultadoApi(porConsulta.body).filter(
        (r) => !r.consultaId || r.consultaId === consultaId
      );
      if (lista.length > 0) return lista;
    }

    const delPaciente = await listarResultadosPorPaciente(opts);
    return delPaciente.filter((r) => r.consultaId === consultaId);
  }

  return listarResultadosPorPaciente(opts);
}

export type GuardarResultadoResult = { item?: ResultadoItem };

/** Registra resultado en `POST /resultado`. */
export async function guardarResultadoEnBd(
  form: ResultadoSeguimientoInput,
  opts?: { cie10DesdeConsulta?: string | null }
): Promise<GuardarResultadoResult> {
  const validacion = validarResultadoSeguimientoParaBd(form);
  if (validacion) throw new Error(validacion);

  const payload = buildResultadoPostPayload(form, {
    cie10DesdeConsulta: opts?.cie10DesdeConsulta,
  });

  const res = await fetch(API_RESULTADO, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const body = await res.json().catch(() => ({}));

  if (res.ok) {
    const parsed =
      body && typeof body === 'object' && !Array.isArray(body)
        ? parseResultadoRow(body as Record<string, unknown>)
        : null;
    return { item: parsed ?? undefined };
  }

  throw new Error(
    formatBackendErrorMessage(body, `No se pudo guardar el resultado (código ${res.status}).`)
  );
}
