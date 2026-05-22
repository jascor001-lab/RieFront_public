/**

 * Resultados clínicos (pestaña 2) — Nest `POST/GET /resultado`.

 */



import { extractConsultaPorPacienteId } from '@/lib/consultaBd';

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

};



const API_RESULTADO = '/api/resultado';



async function fetchJson(url: string): Promise<{ ok: boolean; status: number; body: unknown }> {

  const res = await fetch(url, { method: 'GET', cache: 'no-store' });

  const body = await res.json().catch(() => ({}));

  return { ok: res.ok, status: res.status, body };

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



/** Lista resultados desde Nest (`GET /resultado/consulta/{id}` u otras rutas del proxy). */

export async function listarResultadosSeguimiento(

  opts: CargarResultadosOpciones

): Promise<ResultadoItem[]> {

  const consultaId = opts.consultaId?.trim() || '';

  const pacienteId = opts.pacienteId?.trim() || '';



  if (consultaId) {

    const porConsulta = await fetchJson(

      `/api/resultado/consulta/${encodeURIComponent(consultaId)}`

    );

    if (porConsulta.ok) {

      return parseListaResultadoApi(porConsulta.body);

    }

  }



  if (pacienteId) {

    const porPaciente = await fetchJson(

      `/api/resultado/paciente/${encodeURIComponent(pacienteId)}`

    );

    if (porPaciente.ok) {

      const lista = parseListaResultadoApi(porPaciente.body);

      if (consultaId) {

        return lista.filter((r) => r.consultaId === consultaId);

      }

      return lista;

    }

  }



  const global = await fetchJson(API_RESULTADO);

  if (global.ok) {

    const lista = parseListaResultadoApi(global.body);

    if (consultaId) {

      return lista.filter((r) => r.consultaId === consultaId);

    }

    return lista;

  }



  return [];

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


