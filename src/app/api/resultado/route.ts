import { NextResponse } from 'next/server';
import { devErrorSpread } from '@/lib/security';
import {
  normalizarTipoResultado,
  payloadResultadoDesdeRecord,
  validarResultadoSeguimientoParaBd,
  type ResultadoPostPayload,
} from '@/lib/resultadoBd';
import { getBackendResultadoBase } from '@/lib/backendOrigin';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function resultadoTargets(): string[] {
  const base = getBackendResultadoBase();
  return [base, `${base}/`];
}

export async function GET() {
  const targets = resultadoTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de resultados' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });
      const contentType = res.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(body, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = body;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de resultados',
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ message: 'Body inválido' }, { status: 400 });
  }

  const record = body as Record<string, unknown>;

  const errVal = validarResultadoSeguimientoParaBd({
    consultaId: str(record.consulta_id ?? record.consultaId),
    diagnostico: str(record.diagnostico),
    tipoResultado: normalizarTipoResultado(record.tipo_resultado ?? record.tipoResultado),
    requiereSeguimiento: Boolean(record.requiere_seguimiento ?? record.requiereSeguimiento),
    fechaSgteRevision: str(record.fecha_sgte_revision ?? record.fechaSgteRevision),
  } as Parameters<typeof validarResultadoSeguimientoParaBd>[0]);

  if (errVal) {
    return NextResponse.json({ message: errVal }, { status: 400 });
  }

  let payload: ResultadoPostPayload;
  try {
    payload = payloadResultadoDesdeRecord(record);
  } catch (err) {
    return NextResponse.json(
      {
        message: 'No se pudo preparar el resultado para guardar.',
        ...devErrorSpread(err),
      },
      { status: 400 }
    );
  }
  const targets = resultadoTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de resultados' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });
      const contentType = res.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(responseBody, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de resultados',
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
