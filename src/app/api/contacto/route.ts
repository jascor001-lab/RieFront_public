import { NextResponse } from 'next/server';
import { fetchBackend, proxyGetJson } from '@/lib/backendProxy';
import { getBackendContactoBase } from '@/lib/backendOrigin';

function contactoTargets(): string[] {
  const base = getBackendContactoBase();
  return [base, `${base}/`];
}

export async function GET(req: Request) {
  return proxyGetJson(req, contactoTargets(), 'No se pudo conectar con el servicio de contactos');
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  const targets = contactoTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de contactos' };

  for (const target of targets) {
    try {
      const res = await fetchBackend(target, {
        method: 'POST',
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
      const { devErrorSpread } = await import('@/lib/security');
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de contactos',
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
