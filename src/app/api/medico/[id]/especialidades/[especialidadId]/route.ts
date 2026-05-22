import { NextResponse } from 'next/server';
import {
  asignarEspecialidadAMedicoEnBackend,
  quitarEspecialidadDeMedicoEnBackend,
} from '@/lib/medicoEspecialidadProxy';

type RouteParams = { params: Promise<{ id: string; especialidadId: string }> };

/** POST — asignar una especialidad a un médico. */
export async function POST(_req: Request, { params }: RouteParams) {
  const { id, especialidadId } = await params;
  if (!id?.trim() || !especialidadId?.trim()) {
    return NextResponse.json(
      { message: 'ID de médico y de especialidad son obligatorios.' },
      { status: 400 }
    );
  }

  const result = await asignarEspecialidadAMedicoEnBackend(id, especialidadId);
  if (result.ok) {
    if (result.status === 204) {
      return new NextResponse(null, { status: 204 });
    }
    return NextResponse.json(result.body ?? { ok: true }, { status: result.status });
  }
  return NextResponse.json(result.body, { status: result.status });
}

/** DELETE — quitar una especialidad de un médico. */
export async function DELETE(_req: Request, { params }: RouteParams) {
  const { id, especialidadId } = await params;
  if (!id?.trim() || !especialidadId?.trim()) {
    return NextResponse.json(
      { message: 'ID de médico y de especialidad son obligatorios.' },
      { status: 400 }
    );
  }

  const result = await quitarEspecialidadDeMedicoEnBackend(id, especialidadId);
  if (result.ok) {
    if (result.status === 204) {
      return new NextResponse(null, { status: 204 });
    }
    return NextResponse.json(result.body ?? { ok: true }, { status: result.status });
  }
  return NextResponse.json(result.body, { status: result.status });
}
