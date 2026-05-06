import { NextResponse } from 'next/server';
import { getBackendOrigin } from '@/lib/backendOrigin';

type Params = { params: { ce: string } };

export async function GET(_req: Request, { params }: Params) {
  const ce = (params?.ce || '').trim();

  if (!ce) {
    return NextResponse.json({ message: 'CE requerido' }, { status: 400 });
  }

  try {
    const backendResponse = await fetch(
      `${getBackendOrigin()}/admision/ce/${encodeURIComponent(ce)}`,
      { method: 'GET', cache: 'no-store' }
    );

    const contentType = backendResponse.headers.get('content-type') || '';
    const body = contentType.includes('application/json')
      ? await backendResponse.json()
      : { message: await backendResponse.text() };

    return NextResponse.json(body, { status: backendResponse.status });
  } catch {
    return NextResponse.json(
      { message: 'No se pudo conectar con el servicio de admisión' },
      { status: 502 }
    );
  }
}
