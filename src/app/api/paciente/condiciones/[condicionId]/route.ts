import { NextResponse } from 'next/server';
import { getBackendPacienteBase } from '@/lib/backendOrigin';

type RouteParams = { params: Promise<{ condicionId: string }> };

function targetsCondicion(condicionId: string): string[] {
  const enc = encodeURIComponent(condicionId.trim());
  const base = `${getBackendPacienteBase()}/condiciones/${enc}`;
  return [base, `${base}/`];
}

async function proxy(
  method: 'PATCH' | 'DELETE',
  condicionId: string,
  body?: unknown
): Promise<NextResponse> {
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo actualizar la condición del paciente' };

  for (const target of targetsCondicion(condicionId)) {
    try {
      const init: RequestInit = {
        method,
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
        headers: { accept: 'application/json' },
      };
      if (method === 'PATCH') {
        init.headers = { ...init.headers, 'Content-Type': 'application/json' };
        init.body = JSON.stringify(body ?? {});
      }
      const res = await fetch(target, init);
      const contentType = res.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targetsCondicion(condicionId)[targetsCondicion(condicionId).length - 1]) {
        return NextResponse.json(responseBody, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de condiciones del paciente',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

export async function PATCH(req: Request, { params }: RouteParams) {
  const { condicionId } = await params;
  if (!condicionId?.trim()) {
    return NextResponse.json({ message: 'ID de condición requerido' }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }
  return proxy('PATCH', condicionId, body);
}

export async function DELETE(_req: Request, { params }: RouteParams) {
  const { condicionId } = await params;
  if (!condicionId?.trim()) {
    return NextResponse.json({ message: 'ID de condición requerido' }, { status: 400 });
  }
  return proxy('DELETE', condicionId);
}
