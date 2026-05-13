import { NextResponse } from 'next/server';
import { getBackendTriajeBase } from '@/lib/backendOrigin';

type Params = { params: { dni: string } };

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
    if (Array.isArray(obj.data)) return extractFirstByDni(obj.data, dni);
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      const dataObj = obj.data as Record<string, unknown>;
      if (getDniFromRecord(dataObj) === dni) return dataObj;
    }
    if (getDniFromRecord(obj) === dni) return obj;
  }
  return null;
};

export async function GET(_req: Request, { params }: Params) {
  const dni = (params?.dni || '').trim();

  if (!dni) {
    return NextResponse.json({ message: 'DNI requerido' }, { status: 400 });
  }

  const base = getBackendTriajeBase().replace(/\/+$/g, '');
  const targets = [
    `${base}/dni/${encodeURIComponent(dni)}`,
    `${base}/${encodeURIComponent(dni)}`,
    `${base}?dni=${encodeURIComponent(dni)}`,
    base,
  ];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de triaje' };

  for (const target of targets) {
    try {
      const backendResponse = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (backendResponse.ok) {
        const exact = extractFirstByDni(body, dni);
        if (exact) {
          return NextResponse.json({ data: exact, source: 'triaje-dni' }, { status: 200 });
        }
        if (target === targets[targets.length - 1]) {
          return NextResponse.json({ message: `No se encontró triaje para DNI ${dni}` }, { status: 404 });
        }
        lastStatus = 404;
        lastBody = { message: `No se encontró triaje para DNI ${dni}` };
        continue;
      }

      if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(body, { status: backendResponse.status });
      }

      lastStatus = backendResponse.status;
      lastBody = body;
    } catch {
      lastStatus = 502;
      lastBody = { message: 'No se pudo conectar con el servicio de triaje' };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
