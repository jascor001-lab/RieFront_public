import { NextResponse } from 'next/server';
import { getBackendMedicamentoBase } from '@/lib/backendOrigin';

function targetPaciente(): string {
  return `${getBackendMedicamentoBase()}/paciente`;
}

/** POST — registrar medicamento de un paciente. */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { message: 'Requiere paciente_id y medicamento_id en el body.' },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  if (!String(record.paciente_id ?? '').trim() || !String(record.medicamento_id ?? '').trim()) {
    return NextResponse.json(
      { message: 'paciente_id y medicamento_id son obligatorios.' },
      { status: 400 }
    );
  }

  const pid = String(record.paciente_id ?? '').trim();
  const base = targetPaciente();
  const targets = pid
    ? [
        `${base}/${encodeURIComponent(pid)}`,
        `${base}/${encodeURIComponent(pid)}/`,
        base,
        `${base}/`,
      ]
    : [base, `${base}/`];
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo registrar el medicamento del paciente' };

  for (const target of targets) {
    try {
      const res = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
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
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
