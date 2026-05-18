import { NextResponse } from 'next/server';
import { getBackendTipoDocumentoUrl } from '@/lib/backendOrigin';

/** Proxy GET /api/tablas-maestras/tipo-documento/activos (Nest TipoDocumentoController). */
export async function GET() {
  const base = getBackendTipoDocumentoUrl();
  const targets = [`${base}/activos`, `${base}/activos/`];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con tipos de documento activos' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      });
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
        message: 'No se pudo conectar con tipos de documento activos',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
