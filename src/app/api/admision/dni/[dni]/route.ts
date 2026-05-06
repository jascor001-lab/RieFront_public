import { NextResponse } from 'next/server';
import { getBackendOrigin } from '@/lib/backendOrigin';

type Params = { params: { dni: string } };

export async function GET(_req: Request, { params }: Params) {
  const dni = (params?.dni || '').trim();

  if (!dni) {
    return NextResponse.json({ message: 'DNI requerido' }, { status: 400 });
  }

  try {
    const backendResponse = await fetch(
      `${getBackendOrigin()}/admision/dni/${encodeURIComponent(dni)}`,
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
