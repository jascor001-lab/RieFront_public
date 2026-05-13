import { NextResponse } from 'next/server';
import { getBackendTriajeBase } from '@/lib/backendOrigin';

const getDniFromRecord = (item: Record<string, unknown>): string =>
  String(
    item.dni ??
    item.dni_paciente ??
    item.dniPaciente ??
    item.numero_documento ??
    item.numeroDocumento ??
    item.documento ??
    item.doc ??
    ''
  ).trim();

const extractFirstByDni = (payload: unknown, dni: string): Record<string, unknown> | null => {
  if (!payload) return null;
  if (Array.isArray(payload)) {
    for (const it of payload) {
      if (!it || typeof it !== 'object' || Array.isArray(it)) continue;
      if (getDniFromRecord(it as Record<string, unknown>) === dni) {
        return it as Record<string, unknown>;
      }
    }
    return null;
  }
  if (typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) {
      return extractFirstByDni(obj.data, dni);
    }
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      const dataObj = obj.data as Record<string, unknown>;
      if (getDniFromRecord(dataObj) === dni) return dataObj;
    }
    if (getDniFromRecord(obj) === dni) return obj;
  }
  return null;
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const dni = searchParams.get('dni')?.trim() || '';
  const baseUrl = getBackendTriajeBase().replace(/\/+$/g, '');
  const targets = dni
    ? [`${baseUrl}?dni=${encodeURIComponent(dni)}`, baseUrl]
    : [baseUrl];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de triaje' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (!backendResponse.ok) {
        lastStatus = backendResponse.status;
        lastBody = responseBody;
        continue;
      }

      if (!dni) return NextResponse.json(responseBody, { status: backendResponse.status });

      const exact = extractFirstByDni(responseBody, dni);
      if (exact) {
        return NextResponse.json({ data: exact, source: 'triaje-list' }, { status: 200 });
      }
      lastStatus = 404;
      lastBody = { message: `No se encontró triaje para DNI ${dni}` };
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de triaje',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  const baseUrl = getBackendTriajeBase().replace(/\/+$/g, '');
  const targets = [baseUrl, `${baseUrl}/`];
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de triaje' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(responseBody, { status: backendResponse.status });
      }

      lastStatus = backendResponse.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de triaje',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
