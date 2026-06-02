import { NextResponse } from 'next/server';
import { devErrorSpread } from '@/lib/security';
import { extractConsultasPorPacienteId } from '@/lib/consultaBd';
import { getBackendConsultaBase, getBackendPacienteBase, getBackendResultadoBase } from '@/lib/backendOrigin';
import { parseListaResultadoApi } from '@/lib/resultadoBd';

async function consultaIdsDelPaciente(pacienteId: string): Promise<Set<string>> {
  const base = getBackendConsultaBase();
  const targets = [base, `${base}/`];
  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });
      if (!res.ok) continue;
      const body = await res.json().catch(() => []);
      const consultas = extractConsultasPorPacienteId(body, pacienteId);
      return new Set(consultas.map((c) => c.id).filter(Boolean));
    } catch {
      /* siguiente */
    }
  }
  return new Set();
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ pacienteId: string }> }
) {
  const { pacienteId } = await ctx.params;
  const id = pacienteId.trim();
  if (!id) {
    return NextResponse.json({ message: 'paciente_id requerido' }, { status: 400 });
  }

  const consultaIds = await consultaIdsDelPaciente(id);
  if (consultaIds.size === 0) {
    return NextResponse.json([], { status: 200 });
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
        const lista = parseListaResultadoApi(body).filter(
          (r) => !!r.consultaId && consultaIds.has(r.consultaId)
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
