import 'server-only';

import { NextResponse } from 'next/server';
import { getBackendEspecialidadBase, getBackendOrigin } from '@/lib/backendOrigin';
import { parseEspecialidadesApi } from '@/lib/especialidadApi';

/** Bases Nest para listado (GET/POST colección). */
export function especialidadListTargets(): string[] {
  const origin = getBackendOrigin();
  if (!origin) return [];

  const custom = process.env.BACKEND_ESPECIALIDAD_PATH?.trim();
  if (custom) {
    const segment = custom.replace(/^\/+|\/+$/g, '');
    return [`${origin}/${segment}`, `${origin}/${segment}/`];
  }

  const bases = ['especialidad', 'api/especialidad', 'api/tablas-maestras/especialidad'];
  const out: string[] = [];
  for (const b of bases) {
    out.push(`${origin}/${b}`, `${origin}/${b}/`);
  }
  return out;
}

/** Bases Nest para un registro por ID (GET/PATCH/DELETE). */
export function especialidadByIdTargets(id: string): string[] {
  const enc = encodeURIComponent(id.trim());
  const custom = process.env.BACKEND_ESPECIALIDAD_PATH?.trim();
  if (custom) {
    const segment = custom.replace(/^\/+|\/+$/g, '');
    const origin = getBackendOrigin();
    if (!origin) return [];
    return [`${origin}/${segment}/${enc}`, `${origin}/${segment}/${enc}/`];
  }

  const base = getBackendEspecialidadBase();
  const origin = getBackendOrigin();
  if (!origin) return [];

  const bases = [base, `${origin}/api/especialidad`, `${origin}/api/tablas-maestras/especialidad`];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const b of bases) {
    const t1 = `${b}/${enc}`;
    const t2 = `${b}/${enc}/`;
    if (!seen.has(t1)) {
      seen.add(t1);
      out.push(t1);
    }
    if (!seen.has(t2)) {
      seen.add(t2);
      out.push(t2);
    }
  }
  return out;
}

export function sinBackendEspecialidadResponse(): NextResponse {
  return NextResponse.json(
    {
      message:
        'BACKEND_ORIGIN no está configurado. Defínalo en .env.local (ej. http://localhost:3006).',
    },
    { status: 503 }
  );
}

export async function proxyEspecialidadCollection(
  method: 'GET' | 'POST',
  body?: unknown
): Promise<NextResponse> {
  const targets = especialidadListTargets();
  if (targets.length === 0) return sinBackendEspecialidadResponse();

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el catálogo de especialidades' };
  let bestBody: unknown = lastBody;
  let bestStatus = lastStatus;
  let bestCount = -1;

  for (const target of targets) {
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

      if (res.ok) {
        const count = parseEspecialidadesApi(responseBody).length;
        if (count > bestCount) {
          bestCount = count;
          bestBody = responseBody;
          bestStatus = res.status;
        }
        if (count > 0) {
          return NextResponse.json(responseBody, { status: res.status });
        }
        continue;
      }

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        if (bestCount >= 0) break;
        return NextResponse.json(responseBody, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el catálogo de especialidades',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  if (bestCount >= 0) {
    return NextResponse.json(bestBody, { status: bestStatus });
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

export async function proxyEspecialidadById(
  method: 'GET' | 'PATCH' | 'DELETE',
  id: string,
  body?: unknown
): Promise<NextResponse> {
  const targets = especialidadByIdTargets(id);
  if (targets.length === 0) return sinBackendEspecialidadResponse();

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con la especialidad solicitada' };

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

      if (res.status === 204) {
        return new NextResponse(null, { status: 204 });
      }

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
        message: 'No se pudo conectar con la especialidad solicitada',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
