import { NextResponse } from 'next/server';
import { proxyEspecialidadCollection } from '@/lib/especialidadProxy';

/** GET `/especialidad` — listar catálogo Nest. */
export async function GET() {
  return proxyEspecialidadCollection('GET');
}

/** POST `/especialidad` — crear o listar (según Nest). */
export async function POST(req: Request) {
  let body: unknown = {};
  try {
    const text = await req.text();
    if (text.trim()) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }
  return proxyEspecialidadCollection('POST', body);
}
