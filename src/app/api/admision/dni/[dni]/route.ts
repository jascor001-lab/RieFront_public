import { NextResponse } from 'next/server';
import { getBackendOrigin } from '@/lib/backendOrigin';

type Params = { params: { dni: string } };

export async function GET(_req: Request, { params }: Params) {
  const dni = (params?.dni || '').trim();

  if (!dni) {
    return NextResponse.json({ message: 'DNI requerido' }, { status: 400 });
  }

  const origin = getBackendOrigin();
  const enc = encodeURIComponent(dni);
  const targets = [
    `${origin}/admision/dni/${enc}`,
    `${origin}/api/admision/dni/${enc}`,
  ];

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
      const body = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(body, { status: backendResponse.status });
      }

      lastStatus = backendResponse.status;
      lastBody = body;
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
