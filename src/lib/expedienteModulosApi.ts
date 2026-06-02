/**
 * Cliente: guarda secciones del módulo 2 (evaluación integral) en Nest vía proxy Next.
 */

import { fetchApi } from '@/lib/clientFetch';
import { formatBackendErrorMessage } from '@/lib/backendSync';
import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';
import {
  etiquetaSeccionEvaluacion,
  payloadSeccionEvaluacion,
  RUTA_API_SECCION,
  SECCIONES_EVALUACION_API,
  seccionEvaluacionTieneDatos,
  type SeccionEvaluacionKey,
} from '@/lib/expedienteModulosBd';

async function postSeccion(
  ruta: string,
  payload: Record<string, unknown>
): Promise<void> {
  const res = await fetchApi(ruta, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatBackendErrorMessage(body, res.status) ||
        `Error al guardar (${res.status})`
    );
  }
}

export type ResultadoGuardarSeccionesEvaluacion = {
  ok: boolean;
  guardados: string[];
  omitidos: string[];
  error?: string;
};

/** Persiste antecedentes, desarrollo, área familiar y evaluación clínica en BD. */
export async function guardarSeccionesEvaluacionEnBd(
  expediente: ExpedienteTerapeutico,
  consultaId: string
): Promise<ResultadoGuardarSeccionesEvaluacion> {
  const cid = consultaId.trim();
  if (!cid) {
    return {
      ok: false,
      guardados: [],
      omitidos: [],
      error: 'No hay consulta activa. Complete el motivo de consulta y guarde de nuevo.',
    };
  }

  const guardados: string[] = [];
  const omitidos: string[] = [];
  const errores: string[] = [];

  for (const key of SECCIONES_EVALUACION_API) {
    const etiqueta = etiquetaSeccionEvaluacion(key);
    if (!seccionEvaluacionTieneDatos(expediente, key)) {
      omitidos.push(etiqueta);
      continue;
    }
    try {
      await postSeccion(
        RUTA_API_SECCION[key],
        payloadSeccionEvaluacion(expediente, cid, key)
      );
      guardados.push(etiqueta);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : `No se pudo guardar ${etiqueta}.`;
      errores.push(`${etiqueta}: ${msg}`);
    }
  }

  if (errores.length > 0) {
    return {
      ok: false,
      guardados,
      omitidos,
      error: errores.join(' '),
    };
  }

  return { ok: true, guardados, omitidos };
}

export async function guardarSeccionEvaluacionEnBd(
  expediente: ExpedienteTerapeutico,
  consultaId: string,
  key: SeccionEvaluacionKey
): Promise<void> {
  const cid = consultaId.trim();
  if (!cid) throw new Error('No hay consulta activa.');
  await postSeccion(RUTA_API_SECCION[key], payloadSeccionEvaluacion(expediente, cid, key));
}
