import { NextResponse } from 'next/server';
import { getBackendPacienteBase } from '@/lib/backendOrigin';

type RouteParams = { params: Promise<{ alergiaRegistroId: string }> };

/** DELETE — quitar registro de alergia (`DELETE /api/paciente/alergias/{alergiaRegistroId}`). */
export async function DELETE(_req: Request, { params }: RouteParams) {
  const { alergiaRegistroId } = await params;
  if (!alergiaRegistroId?.trim()) {
    return NextResponse.json({ message: 'ID de registro requerido' }, { status: 400 });
  }

  const enc = encodeURIComponent(alergiaRegistroId.trim());
  const base = `${getBackendPacienteBase()}/alergias`;
  const targets = [`${base}/${enc}`, `${base}/${enc}/`];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo eliminar el registro de alergia' };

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
        message: 'No se pudo eliminar el registro de alergia',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
