import { NextResponse } from 'next/server';
import { getBackendMedicamentoBase } from '@/lib/backendOrigin';

function targets(): string[] {
  const base = getBackendMedicamentoBase();
  return [base, `${base}/`];
}

async function proxyFetch(method: 'GET' | 'POST', body?: unknown) {
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el catálogo de medicamentos' };

  for (const target of targets()) {
    try {
      const init: RequestInit = {
        method,
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
        headers: { accept: 'application/json' },
      };
      if (method === 'POST') {
        init.headers = { ...init.headers, 'Content-Type': 'application/json' };
        init.body = JSON.stringify(body ?? {});
      }

      const res = await fetch(target, init);
      const contentType = res.headers.get('content-type') || '';
      let responseBody: unknown;
      if (contentType.includes('application/json')) {
        responseBody = await res.json();
      } else {
        const text = await res.text();
        try {
          responseBody = JSON.parse(text);
        } catch {
          responseBody = text;
        }
      }

      if (res.status !== 404 || target === targets()[targets().length - 1]) {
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

export async function GET() {
  return proxyFetch('GET');
}

export async function POST(req: Request) {
  let body: unknown = {};
  try {
    const text = await req.text();
    if (text.trim()) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }
  return proxyFetch('POST', body);
}
