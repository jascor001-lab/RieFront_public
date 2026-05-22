import { NextResponse } from 'next/server';
import { extractConsultaPorPacienteId } from '@/lib/consultaBd';
import { getBackendConsultaBase } from '@/lib/backendOrigin';

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ pacienteId: string }> }
) {
  const { pacienteId } = await ctx.params;
  const id = pacienteId.trim();
  if (!id) {
    return NextResponse.json({ message: 'paciente_id requerido' }, { status: 400 });
  }

  const base = getBackendConsultaBase();
  const targets = [base, `${base}/`];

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

      if (!res.ok) {
        if (res.status === 404 && target !== targets[targets.length - 1]) continue;
        return NextResponse.json(body, { status: res.status });
      }

      const item = extractConsultaPorPacienteId(body, id);
      if (!item) {
        return NextResponse.json(
          { message: `No hay consulta registrada para el paciente ${id}` },
          { status: 404 }
        );
      }
      return NextResponse.json(item, { status: 200 });
    } catch (err) {
      if (target === targets[targets.length - 1]) {
        return NextResponse.json(
          {
            message: 'No se pudo conectar con el servicio de consultas',
            ...(process.env.NODE_ENV === 'development' && {
              detail: err instanceof Error ? err.message : String(err),
            }),
          },
          { status: 502 }
        );
      }
    }
  }

  return NextResponse.json({ message: 'No se pudo conectar con el servicio de consultas' }, { status: 502 });
}
