import { NextResponse } from 'next/server';
import { devErrorSpread } from '@/lib/security';
import { getBackendConsultaBase, getBackendResultadoBase } from '@/lib/backendOrigin';
import { parseListaResultadoApi } from '@/lib/resultadoBd';

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ consultaId: string }> }
) {
  const { consultaId } = await ctx.params;
  const id = consultaId.trim();
  if (!id) {
    return NextResponse.json({ message: 'consulta_id requerido' }, { status: 400 });
  }

  const resultadoBase = getBackendResultadoBase();
  const consultaBase = getBackendConsultaBase();
  const targets = [
    `${resultadoBase}/consulta/${encodeURIComponent(id)}`,
    `${resultadoBase}?consulta_id=${encodeURIComponent(id)}`,
    `${consultaBase}/${encodeURIComponent(id)}/resultados`,
    `${consultaBase}/${encodeURIComponent(id)}/resultado`,
  ];

  let lastStatus = 404;
  let lastBody: unknown = { message: `No hay resultados para la consulta ${id}` };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });
      const contentType = res.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.ok) {
        const lista = parseListaResultadoApi(body).filter(
          (r) => !r.consultaId || r.consultaId === id
        );
        return NextResponse.json(lista, { status: 200 });
      }
      lastStatus = res.status;
      lastBody = body;
      if (res.status !== 404) break;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de resultados',
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
