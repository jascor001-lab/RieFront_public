import { NextResponse } from 'next/server';
import { getBackendIcdSearchUrl } from '@/lib/backendOrigin';

const BACKEND_TIMEOUT_MS = 8_000;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim() ?? '';
  const page = searchParams.get('page')?.trim() || '1';

  if (!q) {
    return NextResponse.json({ message: 'Parámetro q requerido' }, { status: 400 });
  }

  const target = `${getBackendIcdSearchUrl()}?q=${encodeURIComponent(q)}&page=${encodeURIComponent(page)}`;

  try {
    const res = await fetch(target, {
      method: 'GET',
      cache: 'no-store',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
    const contentType = res.headers.get('content-type') || '';
    const body = contentType.includes('application/json')
      ? await res.json()
      : { message: await res.text() };
    return NextResponse.json(body, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      {
        message: 'No se pudo conectar con el servicio de enfermedades (CIE)',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
          target,
        }),
      },
      { status: 502 }
    );
  }
}
