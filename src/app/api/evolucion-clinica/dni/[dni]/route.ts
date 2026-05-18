import { NextResponse } from 'next/server';
import { getBackendEvolucionBase } from '@/lib/backendOrigin';

type Params = { params: { dni: string } };

function normalizarDni(raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '').trim();
}

function getDniFromRecord(record: Record<string, unknown>): string {
  return normalizarDni(
    record.dni_paciente ??
      record.dni ??
      record.numero_documento ??
      record.dniPaciente ??
      ''
  );
}

function extractRows(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) {
    return body.filter(
      (x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
    );
  }
  if (!body || typeof body !== 'object') return [];
  const o = body as Record<string, unknown>;
  const keys = ['data', 'items', 'results', 'evoluciones', 'records', 'rows'] as const;
  for (const key of keys) {
    const val = o[key];
    if (Array.isArray(val)) {
      return val.filter(
        (x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
      );
    }
  }
  return [o];
}

function normalizarCodigoEvolucion(raw: unknown): string {
  const s = String(raw ?? '').trim();
  const legacy = s.match(/^EV-(\d{4})-(\d+)$/i);
  if (legacy) return `EV-${legacy[2].padStart(4, '0')}`;
  const simple = s.match(/^EV-(\d+)$/i);
  if (simple) return `EV-${simple[1].padStart(4, '0')}`;
  return '';
}

function dedupeByEvolucion(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  const map = new Map<string, Record<string, unknown>>();
  for (const row of rows) {
    const key =
      normalizarCodigoEvolucion(row.id_evolucion ?? row.id) ||
      `${getDniFromRecord(row)}@@${String(row.fecha_hora ?? '').trim()}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, row);
      continue;
    }
    const prevMs = Date.parse(String(prev.fecha_hora ?? '')) || 0;
    const currMs = Date.parse(String(row.fecha_hora ?? '')) || 0;
    if (currMs >= prevMs) map.set(key, row);
  }
  return Array.from(map.values());
}

export async function GET(_req: Request, { params }: Params) {
  const dni = (params?.dni || '').trim();
  const dniNorm = normalizarDni(dni);

  if (!dniNorm) {
    return NextResponse.json(
      { message: 'DNI requerido' },
      { status: 400 }
    );
  }

  try {
    const backendResponse = await fetch(`${getBackendEvolucionBase()}/dni/${encodeURIComponent(dni)}`, {
      method: 'GET',
      cache: 'no-store',
    });

    const contentType = backendResponse.headers.get('content-type') || '';
    const body = contentType.includes('application/json')
      ? await backendResponse.json()
      : { message: await backendResponse.text() };

    if (!backendResponse.ok) {
      return NextResponse.json(body, { status: backendResponse.status });
    }

    const rows = extractRows(body);
    const filtradas = rows.filter((row) => getDniFromRecord(row) === dniNorm);
    const unicas = dedupeByEvolucion(filtradas);
    return NextResponse.json(unicas, { status: backendResponse.status });
  } catch {
    return NextResponse.json(
      { message: 'No se pudo conectar con el servicio de evolución clínica' },
      { status: 502 }
    );
  }
}
