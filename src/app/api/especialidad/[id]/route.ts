import { NextResponse } from 'next/server';
import { proxyEspecialidadById } from '@/lib/especialidadProxy';

type RouteParams = { params: Promise<{ id: string }> };

/** GET `/especialidad/{id}` — obtener una especialidad por ID. */
export async function GET(_req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de especialidad requerido' }, { status: 400 });
  }
  return proxyEspecialidadById('GET', id);
}

/** PATCH `/especialidad/{id}` — actualizar una especialidad por ID. */
export async function PATCH(req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de especialidad requerido' }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }
  return proxyEspecialidadById('PATCH', id, body);
}

/** DELETE `/especialidad/{id}` — eliminar una especialidad por ID. */
export async function DELETE(_req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de especialidad requerido' }, { status: 400 });
  }
  return proxyEspecialidadById('DELETE', id);
}
