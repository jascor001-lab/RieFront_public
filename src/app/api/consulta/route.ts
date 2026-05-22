import { NextResponse } from 'next/server';
import { consultaPostPayloadDesdeRecord } from '@/lib/consultaBd';
import { getBackendConsultaBase } from '@/lib/backendOrigin';

function consultaTargets(): string[] {
  const base = getBackendConsultaBase();
  return [base, `${base}/`];
}

export async function GET() {
  const targets = consultaTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de consultas' };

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
        message: 'No se pudo conectar con el servicio de consultas',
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
  const medicoId = String(record.medico_id ?? record.medicoId ?? '').trim();
  const pacienteId = String(record.paciente_id ?? record.pacienteId ?? '').trim();

  if (!medicoId) {
    return NextResponse.json({ message: 'medico_id es obligatorio.' }, { status: 400 });
  }
  if (!pacienteId) {
    return NextResponse.json({ message: 'paciente_id es obligatorio.' }, { status: 400 });
  }

  const payload = consultaPostPayloadDesdeRecord(record, {
    pacienteId,
    medicoId,
    citaId: String(record.cita_id ?? record.citaId ?? '').trim() || null,
  });

  const targets = consultaTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de consultas' };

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
        message: 'No se pudo conectar con el servicio de consultas',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
