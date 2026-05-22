import { NextResponse } from 'next/server';
import { getBackendPacienteBase } from '@/lib/backendOrigin';

function pacienteTargets(search: string): string[] {
  const base = getBackendPacienteBase();
  if (!search) {
    return [base, `${base}/`];
  }
  return [`${base}${search}`, `${base}/${search}`];
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const search = url.search;

  const targets = pacienteTargets(search);
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de pacientes' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(responseBody, { status: backendResponse.status });
      }

      lastStatus = backendResponse.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de pacientes',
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

  const targets = [getBackendPacienteBase(), `${getBackendPacienteBase()}/`];
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de pacientes' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(responseBody, { status: backendResponse.status });
      }

      lastStatus = backendResponse.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de pacientes',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
