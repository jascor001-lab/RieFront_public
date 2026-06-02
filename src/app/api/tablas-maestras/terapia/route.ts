import { NextResponse } from 'next/server';
import { proxyGetJson, proxyPostJson } from '@/lib/backendProxy';
import { terapiaListTargets, terapiaPostTargets } from '@/lib/terapiaProxy';

/** GET catálogo de terapias (`/tablas-maestras/terapia`). */
export async function GET(req: Request) {
  const targets = terapiaListTargets();
  if (targets.length === 0) {
    return NextResponse.json(
      { message: 'Configure BACKEND_ORIGIN en .env.local' },
      { status: 503 }
    );
  }
  return proxyGetJson(req, targets, 'No se pudo conectar con el catálogo de terapias');
}

/** POST — crear terapia específica. */
export async function POST(req: Request) {
  const targets = terapiaPostTargets();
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
  return proxyPostJson(req, targets, body, 'No se pudo crear la terapia en el catálogo');
}
