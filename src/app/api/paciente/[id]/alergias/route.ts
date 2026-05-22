import { NextResponse } from 'next/server';
import { getBackendPacienteBase } from '@/lib/backendOrigin';

type RouteParams = { params: Promise<{ id: string }> };

function targetsAlergias(pacienteId: string): string[] {
  const enc = encodeURIComponent(pacienteId.trim());
  const base = `${getBackendPacienteBase()}/${enc}/alergias`;
  return [base, `${base}/`];
}

/** GET — alergias registradas del paciente (`GET /api/paciente/{id}/alergias`). */
export async function GET(_req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de paciente requerido' }, { status: 400 });
  }

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudieron obtener las alergias del paciente' };

  for (const target of targetsAlergias(id)) {
    try {
      const res = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
        headers: { accept: 'application/json' },
      });
      const contentType = res.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targetsAlergias(id)[targetsAlergias(id).length - 1]) {
        return NextResponse.json(responseBody, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudieron obtener las alergias del paciente',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

/** POST — registrar alergia del paciente (`POST /api/paciente/{id}/alergias`). */
export async function POST(req: Request, { params }: RouteParams) {
  const { id } = await params;
  const pid = id?.trim();
  if (!pid) {
    return NextResponse.json({ message: 'ID de paciente requerido' }, { status: 400 });
  }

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
  if (!String(record.alergia_id ?? '').trim()) {
    return NextResponse.json({ message: 'alergia_id es obligatorio.' }, { status: 400 });
  }

  const payload = {
    ...record,
    paciente_id: String(record.paciente_id ?? pid).trim() || pid,
  };

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo registrar la alergia del paciente' };

  for (const target of targetsAlergias(pid)) {
    try {
      const res = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });
      const contentType = res.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targetsAlergias(pid)[targetsAlergias(pid).length - 1]) {
        return NextResponse.json(responseBody, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo registrar la alergia del paciente',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
