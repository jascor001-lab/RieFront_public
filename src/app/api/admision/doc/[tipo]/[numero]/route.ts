import { NextResponse } from 'next/server';
import { getBackendOrigin } from '@/lib/backendOrigin';

type Params = { params: { tipo: string; numero: string } };

export async function GET(_req: Request, { params }: Params) {
  const tipo = (params?.tipo || '').trim().toLowerCase();
  const numero = (params?.numero || '').trim();

  if (!tipo || !numero) {
    return NextResponse.json({ message: 'Tipo y número de documento requeridos' }, { status: 400 });
  }

  try {
    const backendResponse = await fetch(
      `${getBackendOrigin()}/admision/${encodeURIComponent(tipo)}/${encodeURIComponent(numero)}`,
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
