import { NextResponse } from 'next/server';
import { getBackendPacienteBase, getBackendResultadoBase } from '@/lib/backendOrigin';

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ pacienteId: string }> }
) {
  const { pacienteId } = await ctx.params;
  const id = pacienteId.trim();
  if (!id) {
    return NextResponse.json({ message: 'paciente_id requerido' }, { status: 400 });
  }

  const resultadoBase = getBackendResultadoBase();
  const pacienteBase = getBackendPacienteBase();
  const targets = [
    `${resultadoBase}?paciente_id=${encodeURIComponent(id)}`,
    `${resultadoBase}/paciente/${encodeURIComponent(id)}`,
    `${pacienteBase}/${encodeURIComponent(id)}/resultados`,
    `${pacienteBase}/${encodeURIComponent(id)}/resultado`,
  ];

  let lastStatus = 404;
  let lastBody: unknown = { message: `No hay resultados para el paciente ${id}` };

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
        return NextResponse.json(body, { status: 200 });
      }
      lastStatus = res.status;
      lastBody = body;
      if (res.status !== 404) break;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de resultados',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
