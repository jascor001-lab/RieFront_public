import { NextResponse } from 'next/server';
import { devErrorSpread } from '@/lib/security';
import { fetchBackend, proxyGetJson } from '@/lib/backendProxy';
import { getBackendOrigin } from '@/lib/backendOrigin';
import { sanitizeAdmisionPostBody } from '@/lib/tipoDocumento';

function admisionTargets(): string[] {
  const origin = getBackendOrigin();
  return [
    `${origin}/admision`,
    `${origin}/admision/`,
    `${origin}/api/admision`,
    `${origin}/api/admision/`,
  ];
}

export async function GET(req: Request) {
  return proxyGetJson(
    req,
    admisionTargets(),
    'No se pudo conectar con el servicio de admisión'
  );
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  const sanitized = sanitizeAdmisionPostBody(body);
  if (!sanitized) {
    return NextResponse.json(
      { message: 'Body inválido: se requiere paciente_id (UUID) y opcionalmente fecha_admision (YYYY-MM-DD).' },
      { status: 400 }
    );
  }

  const targets = admisionTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de admisión' };
  let solo404 = true;

  for (const target of targets) {
    try {
      const backendResponse = await fetchBackend(target, {
        method: 'POST',
        req,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sanitized),
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (backendResponse.status !== 404) {
        solo404 = false;
        return NextResponse.json(responseBody, { status: backendResponse.status });
      }

      lastStatus = backendResponse.status;
      lastBody = responseBody;
    } catch (err) {
      solo404 = false;
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de admisión',
        ...devErrorSpread(err),
      };
    }
  }

  /** Sin tabla/ruta admisión en Nest: el alta ya se guardó en POST /api/paciente. */
  if (solo404 && lastStatus === 404) {
    const pacienteId = String(sanitized.paciente_id ?? '');
    const fechaAdm = String(sanitized.fecha_admision ?? '');
    return NextResponse.json(
      {
        paciente_id: pacienteId,
        fecha_admision: fechaAdm,
        fecha: fechaAdm,
        registrado_via: 'paciente',
      },
      { status: 201 }
    );
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
