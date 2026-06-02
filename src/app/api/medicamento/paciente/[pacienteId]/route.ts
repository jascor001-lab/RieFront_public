import { NextResponse } from 'next/server';
import { devErrorSpread } from '@/lib/security';
import { getBackendMedicamentoBase } from '@/lib/backendOrigin';

type RouteParams = { params: Promise<{ pacienteId: string }> };

/** GET — listar medicamentos registrados de un paciente. */
export async function GET(_req: Request, { params }: RouteParams) {
  const { pacienteId } = await params;
  if (!pacienteId?.trim()) {
    return NextResponse.json({ message: 'pacienteId requerido' }, { status: 400 });
  }

  const enc = encodeURIComponent(pacienteId.trim());
  const base = `${getBackendMedicamentoBase()}/paciente`;
  /** Nest: listado por body/query o por path según versión del API. */
  const targets = [
    `${base}/${enc}`,
    `${base}/${enc}/`,
    `${base}?paciente_id=${enc}`,
    base,
    `${base}/`,
  ];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo obtener los medicamentos del paciente' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
        headers: { accept: 'application/json' },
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
        message: 'No se pudo obtener los medicamentos del paciente',
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

/** POST — registrar medicamento del paciente. */
export async function POST(req: Request, { params }: RouteParams) {
  const { pacienteId } = await params;
  const pid = pacienteId?.trim();
  if (!pid) {
    return NextResponse.json({ message: 'pacienteId requerido' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { message: 'Requiere medicamento_id en el body.' },
      { status: 400 }
    );
  }

  const record: Record<string, unknown> = {
    ...(body as Record<string, unknown>),
    paciente_id: pid,
  };
  if (!String(record.medicamento_id ?? '').trim()) {
    return NextResponse.json({ message: 'medicamento_id es obligatorio.' }, { status: 400 });
  }

  const enc = encodeURIComponent(pid);
  const base = `${getBackendMedicamentoBase()}/paciente`;
  const targets = [base, `${base}/`, `${base}/${enc}`, `${base}/${enc}/`];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo registrar el medicamento del paciente' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(record),
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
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
        message: 'No se pudo registrar el medicamento del paciente',
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
