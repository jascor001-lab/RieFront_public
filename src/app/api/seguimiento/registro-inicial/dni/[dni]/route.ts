import { NextResponse } from 'next/server';
import { extractRegistroPorDni } from '@/lib/registroSeguimientoBd';
import { getRegistroSeguimientoProxyBases } from '@/lib/registroSeguimientoProxy';

type Params = { params: { dni: string } };

export async function GET(_req: Request, { params }: Params) {
  const dni = (params?.dni || '').trim();
  if (!dni) {
    return NextResponse.json({ message: 'DNI requerido' }, { status: 400 });
  }

  const bases = getRegistroSeguimientoProxyBases();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de registro inicial' };

  for (const base of bases) {
    const targets = [
      `${base}/dni/${encodeURIComponent(dni)}`,
      `${base}?dni=${encodeURIComponent(dni)}`,
      base,
    ];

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

        if (backendResponse.ok) {
          const exact = extractRegistroPorDni(body, dni);
          if (exact) {
            return NextResponse.json({ data: exact, source: 'registro-inicial-dni' }, { status: 200 });
          }
          if (body && typeof body === 'object' && !Array.isArray(body) && 'id' in (body as object)) {
            return NextResponse.json({ data: body, source: 'registro-inicial-dni' }, { status: 200 });
          }
          if (target === targets[targets.length - 1]) {
            return NextResponse.json(
              { message: `No se encontró registro inicial para DNI ${dni}` },
              { status: 404 }
            );
          }
          continue;
        }

        if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
          return NextResponse.json(body, { status: backendResponse.status });
        }

        lastStatus = backendResponse.status;
        lastBody = body;
      } catch {
        lastStatus = 502;
        lastBody = { message: 'No se pudo conectar con el servicio de registro inicial' };
      }
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
