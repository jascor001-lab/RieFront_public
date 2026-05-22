import { NextResponse } from 'next/server';
import { extractRegistroPorDni } from '@/lib/registroSeguimientoBd';
import { getRegistroSeguimientoProxyBases } from '@/lib/registroSeguimientoProxy';

/** GET legacy (triaje por DNI). Para guardar use `POST /api/consulta`. */

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const dni = searchParams.get('dni')?.trim() || '';
  const bases = getRegistroSeguimientoProxyBases();

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de consulta (legacy)' };

  for (const base of bases) {
    const targets = dni
      ? [`${base}?dni=${encodeURIComponent(dni)}`, `${base}/dni/${encodeURIComponent(dni)}`, base]
      : [base, `${base}/`];

    for (const target of targets) {
      try {
        const backendResponse = await fetch(target, {
          method: 'GET',
          cache: 'no-store',
          signal: AbortSignal.timeout(14_000),
        });

        const contentType = backendResponse.headers.get('content-type') || '';
        const responseBody = contentType.includes('application/json')
          ? await backendResponse.json()
          : { message: await backendResponse.text() };

        if (!backendResponse.ok) {
          lastStatus = backendResponse.status;
          lastBody = responseBody;
          continue;
        }

        if (!dni) return NextResponse.json(responseBody, { status: backendResponse.status });

        const exact = extractRegistroPorDni(responseBody, dni);
        if (exact) {
          return NextResponse.json({ data: exact, source: 'registro-inicial' }, { status: 200 });
        }
        lastStatus = 404;
        lastBody = { message: `No se encontró consulta para DNI ${dni}` };
      } catch (err) {
        lastStatus = 502;
        lastBody = {
          message: 'No se pudo conectar con el servicio de consulta (legacy)',
          ...(process.env.NODE_ENV === 'development' && {
            detail: err instanceof Error ? err.message : String(err),
          }),
        };
      }
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

export async function POST() {
  return NextResponse.json(
    { message: 'Use POST /api/consulta con paciente_id y medico_id.' },
    { status: 410 }
  );
}
