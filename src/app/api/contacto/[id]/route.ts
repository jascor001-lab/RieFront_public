import { NextResponse } from 'next/server';
import { devErrorSpread } from '@/lib/security';
import { fetchBackend } from '@/lib/backendProxy';
import { getBackendContactoBase } from '@/lib/backendOrigin';

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de contacto requerido' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  const enc = encodeURIComponent(id.trim());
  const targets = [`${getBackendContactoBase()}/${enc}`, `${getBackendContactoBase()}/${enc}/`];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo actualizar el contacto' };

  for (const target of targets) {
    try {
      const res = await fetchBackend(target, {
        method: 'PATCH',
        req,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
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
        message: 'No se pudo actualizar el contacto',
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
