import { NextResponse } from 'next/server';
import { getBackendOrigin } from '@/lib/backendOrigin';

export async function GET() {
  const baseUrl = `${getBackendOrigin()}/admision`;
  const targets = [baseUrl, `${baseUrl}/`];
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de admisión' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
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

  const baseUrl = `${getBackendOrigin()}/admision`;
  const targets = [baseUrl, `${baseUrl}/`];
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de admisión' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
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
