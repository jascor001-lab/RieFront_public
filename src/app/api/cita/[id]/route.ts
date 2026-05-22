import { NextResponse } from 'next/server';
import { getBackendCitaBase, getBackendOrigin } from '@/lib/backendOrigin';

function baseCitaTargets(id: string): string[] {
  const enc = encodeURIComponent(id);
  const primary = getBackendCitaBase();
  const legacy = `${getBackendOrigin()}/api/cita`;
  return [
    `${primary}/${enc}`,
    `${primary}/${enc}/`,
    `${legacy}/${enc}`,
    `${legacy}/${enc}/`,
  ];
}

async function proxyConBody(
  id: string,
  method: 'PATCH' | 'PUT',
  body: unknown
): Promise<{ status: number; body: unknown }> {
  const targets = baseCitaTargets(id);
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de citas' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
      });
      const contentType = res.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return { status: res.status, body: responseBody };
      }

      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de citas',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return { status: lastStatus, body: lastBody };
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }
  const res = await proxyConBody(id, 'PATCH', body);
  if (res.status === 404 || res.status === 405) {
    const fallback = await proxyConBody(id, 'PUT', body);
    return NextResponse.json(fallback.body, { status: fallback.status });
  }
  return NextResponse.json(res.body, { status: res.status });
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }
  const res = await proxyConBody(id, 'PUT', body);
  return NextResponse.json(res.body, { status: res.status });
}
