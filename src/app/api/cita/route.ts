import { NextResponse } from 'next/server';
import { getBackendOrigin } from '@/lib/backendOrigin';

const baseCita = () => `${getBackendOrigin()}/cita`;

export async function GET() {
  const targets = [baseCita(), `${baseCita()}/`];
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de citas' };

  for (const target of targets) {
    try {
      const res = await fetch(target, { method: 'GET', cache: 'no-store' });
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
        message: 'No se pudo conectar con el servicio de citas',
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

  const targets = [baseCita(), `${baseCita()}/`];
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de citas' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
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
        message: 'No se pudo conectar con el servicio de citas',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
