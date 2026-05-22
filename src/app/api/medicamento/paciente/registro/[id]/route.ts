import { NextResponse } from 'next/server';
import { getBackendMedicamentoBase } from '@/lib/backendOrigin';

type RouteParams = { params: Promise<{ id: string }> };

/** DELETE — quitar un registro de medicamento del paciente. */
export async function DELETE(_req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de registro requerido' }, { status: 400 });
  }

  const enc = encodeURIComponent(id.trim());
  const base = `${getBackendMedicamentoBase()}/paciente/registro`;
  const targets = [`${base}/${enc}`, `${base}/${enc}/`];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo eliminar el registro de medicamento' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'DELETE',
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
        headers: { accept: 'application/json' },
      });

      if (res.status === 204) {
        return new NextResponse(null, { status: 204 });
      }

      const contentType = res.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(responseBody, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo eliminar el registro de medicamento',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
