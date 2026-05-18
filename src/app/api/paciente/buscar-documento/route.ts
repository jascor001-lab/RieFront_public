import { NextResponse } from 'next/server';
import { getBackendPacienteBase } from '@/lib/backendOrigin';

/** Proxy a GET /api/paciente/buscar-documento?tipo=&numero= (Nest PacienteController). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const tipo = url.searchParams.get('tipo')?.trim();
  const numero = url.searchParams.get('numero')?.trim();

  if (!tipo || !numero) {
    return NextResponse.json(
      { message: 'Query requeridos: tipo (id tipo documento) y numero' },
      { status: 400 }
    );
  }

  const qs = `?tipo=${encodeURIComponent(tipo)}&numero=${encodeURIComponent(numero)}`;
  const base = getBackendPacienteBase();
  const targets = [`${base}/buscar-documento${qs}`];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con buscar-documento' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      let responseBody: unknown;
      if (backendResponse.status === 204) {
        responseBody = null;
      } else if (contentType.includes('application/json')) {
        responseBody = await backendResponse.json().catch(() => null);
      } else {
        responseBody = { message: await backendResponse.text() };
      }

      if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(responseBody, { status: backendResponse.status });
      }

      lastStatus = backendResponse.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con buscar-documento',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
