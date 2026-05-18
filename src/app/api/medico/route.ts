import { NextResponse } from 'next/server';
import { getBackendMedicoBase } from '@/lib/backendOrigin';

function medicoTargets(): string[] {
  const base = getBackendMedicoBase();
  return [base, `${base}/`];
}

async function proxyMedico(
  method: 'GET' | 'POST',
  body?: unknown
): Promise<{ status: number; body: unknown }> {
  const targets = medicoTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de médicos' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
        body: method === 'POST' ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
        return { status: backendResponse.status, body: responseBody };
      }

      lastStatus = backendResponse.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de médicos',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return { status: lastStatus, body: lastBody };
}

export async function GET() {
  const { status, body } = await proxyMedico('GET');
  return NextResponse.json(body, { status });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  const { status, body: responseBody } = await proxyMedico('POST', body);
  return NextResponse.json(responseBody, { status });
}
