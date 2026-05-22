import { NextResponse } from 'next/server';
import {
  buildCitaNestPostPayload,
  citaInputDesdeBody,
  esPayloadNestCita,
  validarCitaInput,
} from '@/lib/citaBd';
import { getBackendCitaBase, getBackendOrigin } from '@/lib/backendOrigin';

function baseCitaTargets(): string[] {
  const primary = getBackendCitaBase();
  const legacy = `${getBackendOrigin()}/api/cita`;
  return [primary, `${primary}/`, legacy, `${legacy}/`];
}

export async function GET() {
  const targets = baseCitaTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de citas' };

  for (const target of targets) {
    try {
      const res = await fetch(target, { method: 'GET', cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(body, { status: res.status });
      }

      lastStatus = res.status;
      lastBody = body;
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

  return NextResponse.json(lastBody, { status: lastStatus });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      {
        message:
          'Body inválido. Requiere especialidad_id, paciente_id, fh_inicio, fh_fin y observaciones (doctor).',
      },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const payload = esPayloadNestCita(record)
    ? record
    : (() => {
        const input = citaInputDesdeBody(record);
        const errorValidacion = validarCitaInput(input);
        if (errorValidacion) {
          return { error: errorValidacion } as const;
        }
        const built = buildCitaNestPostPayload(input);
        if (!built) {
          return { error: 'No se pudo armar el payload de la cita.' } as const;
        }
        return built;
      })();

  if ('error' in payload && typeof payload.error === 'string') {
    return NextResponse.json({ message: payload.error }, { status: 400 });
  }

  const targets = baseCitaTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de citas' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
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
        message: 'No se pudo conectar con el servicio de citas',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
