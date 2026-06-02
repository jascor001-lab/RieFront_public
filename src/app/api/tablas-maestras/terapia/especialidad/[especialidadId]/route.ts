import { NextResponse } from 'next/server';
import { proxyGetJson } from '@/lib/backendProxy';
import { terapiaPorEspecialidadTargets } from '@/lib/terapiaProxy';

type Params = { params: { especialidadId: string } };

/** GET terapias filtradas por especialidad. */
export async function GET(req: Request, { params }: Params) {
  const id = params.especialidadId?.trim() ?? '';
  if (!id) {
    return NextResponse.json({ message: 'especialidadId requerido' }, { status: 400 });
  }
  const targets = terapiaPorEspecialidadTargets(id);
  if (targets.length === 0) {
    return NextResponse.json(
      { message: 'Configure BACKEND_ORIGIN en .env.local' },
      { status: 503 }
    );
  }
  return proxyGetJson(
    req,
    targets,
    'No se pudo conectar con terapias por especialidad'
  );
}
