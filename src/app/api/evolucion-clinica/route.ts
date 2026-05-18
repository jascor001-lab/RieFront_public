import { NextResponse } from 'next/server';
import { getBackendEvolucionBase } from '@/lib/backendOrigin';

const BACKEND_URL = () => `${getBackendEvolucionBase()}/`;

export async function GET() {
  try {
    const backendResponse = await fetch(BACKEND_URL(), {
      method: 'GET',
      cache: 'no-store',
    });

    const contentType = backendResponse.headers.get('content-type') || '';
    const responseBody = contentType.includes('application/json')
      ? await backendResponse.json()
      : { message: await backendResponse.text() };

    return NextResponse.json(responseBody, { status: backendResponse.status });
  } catch (err) {
    const hint =
      'Compruebe que el backend esté en marcha y que NEXT_PUBLIC_BACKEND_ORIGIN (y si aplica NEXT_PUBLIC_BACKEND_EVOLUCION_PATH) en .env.local apunten al API real; reinicie npm run dev tras cambiar el .env.';
    return NextResponse.json(
      {
        message: `No se pudo conectar con el servicio de evolución clínica. ${hint}`,
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      },
      { status: 502 }
    );
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  try {
    const backendResponse = await fetch(BACKEND_URL(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    const contentType = backendResponse.headers.get('content-type') || '';
    const responseBody = contentType.includes('application/json')
      ? await backendResponse.json()
      : { message: await backendResponse.text() };

    return NextResponse.json(responseBody, { status: backendResponse.status });
  } catch (err) {
    const hint =
      'Compruebe que el backend esté en marcha y que NEXT_PUBLIC_BACKEND_ORIGIN (y si aplica NEXT_PUBLIC_BACKEND_EVOLUCION_PATH) en .env.local apunten al API real; reinicie npm run dev tras cambiar el .env.';
    return NextResponse.json(
      {
        message: `No se pudo conectar con el servicio de evolución clínica. ${hint}`,
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      },
      { status: 502 }
    );
  }
}
