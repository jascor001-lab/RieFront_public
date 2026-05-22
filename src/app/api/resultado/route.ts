import { NextResponse } from 'next/server';
import {
  buildResultadoPostPayload,
  validarResultadoSeguimientoParaBd,
  type ResultadoSeguimientoInput,
} from '@/lib/resultadoBd';
import { getBackendResultadoBase } from '@/lib/backendOrigin';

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
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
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
  const form: ResultadoSeguimientoInput = {
    consultaId: String(record.consulta_id ?? record.consultaId ?? '').trim(),
    diagnostico: String(record.diagnostico ?? '').trim(),
    codigoCie10: String(record.codigo_cie10 ?? record.codigoCie10 ?? '').trim(),
    codigoCie10Nombre: String(record.codigo_cie10_nombre ?? record.codigoCie10Nombre ?? '').trim(),
    servicioDerivadoId: String(record.servicio_derivado ?? record.servicioDerivado ?? '').trim(),
    servicioDerivadoNombre: '',
    tipoResultado: String(record.tipo_resultado ?? record.tipoResultado ?? 'CONTROL') as ResultadoSeguimientoInput['tipoResultado'],
    indicaciones: String(record.indicaciones ?? '').trim(),
    requiereSeguimiento: Boolean(record.requiere_seguimiento ?? record.requiereSeguimiento),
    fechaSgteRevision: String(record.fecha_sgte_revision ?? record.fechaSgteRevision ?? '').trim(),
  };

  const errVal = validarResultadoSeguimientoParaBd(form);
  if (errVal) {
    return NextResponse.json({ message: errVal }, { status: 400 });
  }

  const payload = buildResultadoPostPayload(form);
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
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
