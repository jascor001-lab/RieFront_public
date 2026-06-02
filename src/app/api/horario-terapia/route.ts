import { NextResponse } from 'next/server';
import { proxyPostJson } from '@/lib/backendProxy';
import { horarioTerapiaPostTargets } from '@/lib/horarioTerapiaProxy';

/** POST — crear horario de terapia (`/horario-terapia`). */
export async function POST(req: Request) {
  const targets = horarioTerapiaPostTargets();
  if (targets.length === 0) {
    return NextResponse.json(
      { message: 'Configure BACKEND_ORIGIN en .env.local' },
      { status: 503 }
    );
  }
  let body: unknown = {};
  try {
    const text = await req.text();
    if (text.trim()) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }
  return proxyPostJson(
    req,
    targets,
    body,
    'No se pudo crear el horario de terapia en el servidor'
  );
}
