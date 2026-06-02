import { NextResponse } from 'next/server';
import { proxyGetJson } from '@/lib/backendProxy';
import { tipoEspecialistaListTargets } from '@/lib/terapiaProxy';

/** GET tipos de especialista (tabla maestra). */
export async function GET(req: Request) {
  const targets = tipoEspecialistaListTargets();
  if (targets.length === 0) {
    return NextResponse.json(
      { message: 'Configure BACKEND_ORIGIN en .env.local' },
      { status: 503 }
    );
  }
  return proxyGetJson(
    req,
    targets,
    'No se pudo conectar con tipos de especialista'
  );
}
