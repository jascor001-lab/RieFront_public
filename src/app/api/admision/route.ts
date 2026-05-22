import { NextResponse } from 'next/server';
import { getBackendOrigin } from '@/lib/backendOrigin';
import { sanitizeAdmisionPostBody } from '@/lib/tipoDocumento';

function admisionTargets(): string[] {
  const origin = getBackendOrigin();
  return [
    `${origin}/admision`,
    `${origin}/admision/`,
    `${origin}/api/admision`,
    `${origin}/api/admision/`,
  ];
}

export async function GET() {
  const targets = admisionTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de admisión' };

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
        message: 'No se pudo conectar con el servicio de admisión',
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

  const sanitized = sanitizeAdmisionPostBody(body);
  if (!sanitized) {
    return NextResponse.json(
      { message: 'Body inválido: se requiere paciente_id (UUID) y opcionalmente fecha_admision (YYYY-MM-DD).' },
      { status: 400 }
    );
  }

  const targets = admisionTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de admisión' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sanitized),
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
        message: 'No se pudo conectar con el servicio de admisión',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
