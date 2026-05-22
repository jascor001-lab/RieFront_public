import { NextResponse } from 'next/server';
import { getBackendMedicamentoBase } from '@/lib/backendOrigin';

type RouteParams = { params: Promise<{ id: string }> };

async function proxy(
  method: 'GET' | 'PATCH' | 'DELETE',
  id: string,
  body?: unknown
): Promise<NextResponse> {
  const enc = encodeURIComponent(id.trim());
  const base = getBackendMedicamentoBase();
  const targets = [`${base}/${enc}`, `${base}/${enc}/`];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el catálogo de medicamentos' };

  for (const target of targets) {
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

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(responseBody, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el catálogo de medicamentos',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

export async function GET(_req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de medicamento requerido' }, { status: 400 });
  }
  return proxy('GET', id);
}

export async function PATCH(req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de medicamento requerido' }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }
  return proxy('PATCH', id, body);
}

export async function DELETE(_req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de medicamento requerido' }, { status: 400 });
  }
  return proxy('DELETE', id);
}
