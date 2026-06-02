import { NextResponse } from 'next/server';
import { proxyPostJson } from '@/lib/backendProxy';
import { areaFamiliarTargets } from '@/lib/expedienteModulosProxy';

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  const targets = areaFamiliarTargets();
  if (targets.length === 0) {
    return NextResponse.json(
      { message: 'Configure BACKEND_ORIGIN en .env.local' },
      { status: 503 }
    );
  }

  return proxyPostJson(
    req,
    targets,
    body,
    'No se pudo guardar área familiar en el servidor'
  );
}
