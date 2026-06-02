import { NextResponse } from 'next/server';
import { devErrorSpread } from '@/lib/security';
import { fetchBackend } from '@/lib/backendProxy';
import { getBackendMedicoBase } from '@/lib/backendOrigin';
import {
  correoValidoParaMedico,
  formatBackendErrorMessage,
  normalizeMedicoNestPostBody,
} from '@/lib/backendSync';
import {
  especialidadIdAsignableEnBd,
  especialidadIdParaApi,
  especialidadesIdsDesdeRegistro,
  especialidadesNumericasParaNest,
  nombresEspecialidadesDesdeRegistro,
} from '@/lib/especialidadApi';
import { asignarEspecialidadAMedicoEnBackend } from '@/lib/medicoEspecialidadProxy';
import { CATALOGO_ESPECIALIDAD_DEFAULT } from '@/lib/catalogoEspecialidadDefault';
import {
  enriquecerMedicosConEspecialidad,
  enriquecerMedicosConEspecialidadDesdeNest,
  guardarEspecialidadOverlay,
} from '@/lib/medicoEspecialidadOverlay';
import { nombresEspecialidadPorIds } from '@/lib/especialidadApi';

function medicoTargets(): string[] {
  const base = getBackendMedicoBase();
  return [base, `${base}/`];
}

async function proxyMedico(
  method: 'GET' | 'POST',
  req?: Request,
  body?: unknown
): Promise<{ status: number; body: unknown }> {
  const targets = medicoTargets();
  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de médicos' };

  for (const target of targets) {
    try {
      const backendResponse = await fetchBackend(target, {
        method,
        req,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
        body: method === 'POST' ? JSON.stringify(body) : undefined,
      });

      const contentType = backendResponse.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await backendResponse.json()
        : { message: await backendResponse.text() };

      if (backendResponse.status !== 404 || target === targets[targets.length - 1]) {
        return { status: backendResponse.status, body: responseBody };
      }

      lastStatus = backendResponse.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de médicos',
        ...devErrorSpread(err),
      };
    }
  }

  return { status: lastStatus, body: lastBody };
}

function idsEspecialidadDesdeBody(record: Record<string, unknown>): number[] {
  const rawArr = record.especialidades ?? record.especialidadesIds;
  if (Array.isArray(rawArr)) {
    return especialidadesNumericasParaNest(rawArr);
  }
  const legacy = especialidadIdParaApi(record.especialidad_id ?? record.especialidadId ?? '');
  if (legacy && especialidadIdAsignableEnBd(legacy)) {
    return [Number(legacy)];
  }
  return [];
}

async function asegurarEspecialidadesEnMedico(
  medicoId: string,
  espIds: number[]
): Promise<{ ok: boolean; status: number; body: unknown }> {
  let lastBody: unknown = null;
  let lastStatus = 200;

  for (const espId of espIds) {
    const assign = await asignarEspecialidadAMedicoEnBackend(medicoId, String(espId));
    if (!assign.ok) {
      return assign;
    }
    lastBody = assign.body;
    lastStatus = assign.status;
  }

  return { ok: true, status: lastStatus, body: lastBody };
}

export async function GET(req: Request) {
  const { status, body } = await proxyMedico('GET', req);
  const conRelacion = await enriquecerMedicosConEspecialidadDesdeNest(body);
  const enriched = await enriquecerMedicosConEspecialidad(conRelacion);
  return NextResponse.json(enriched, { status });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'JSON inválido' }, { status: 400 });
  }

  const record =
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;

  const espIds = record ? idsEspecialidadDesdeBody(record) : [];
  const dni = String(record?.numero_documento ?? record?.dni ?? '').trim();

  if (espIds.length === 0) {
    return NextResponse.json(
      {
        message:
          'Seleccione al menos una especialidad del catálogo (campo especialidades con IDs numéricos).',
      },
      { status: 400 }
    );
  }

  const correoRaw = record?.correo ?? record?.email;
  const correoStr = typeof correoRaw === 'string' ? correoRaw.trim() : '';
  if (correoStr && !correoValidoParaMedico(correoStr)) {
    return NextResponse.json(
      {
        message:
          'Correo electrónico inválido. Use un formato como nombre@dominio.com o déjelo vacío.',
      },
      { status: 400 }
    );
  }

  const nestBody =
    record != null
      ? normalizeMedicoNestPostBody({
          numero_documento: record.numero_documento ?? record.dni,
          tipo_documento_id: record.tipo_documento_id ?? '1',
          nombre: record.nombre ?? record.nombres,
          paterno: record.paterno ?? record.apellidoPaterno,
          materno: record.materno ?? record.apellidoMaterno,
          correo: correoStr || null,
          telefono: record.telefono,
          numero_colegiado: record.numero_colegiado ?? record.cmp,
          activo: record.activo !== false,
          especialidades: espIds,
        })
      : body;

  const { status, body: responseBody } = await proxyMedico('POST', req, nestBody);

  if ((status === 201 || status === 200) && responseBody && typeof responseBody === 'object') {
    const created = responseBody as Record<string, unknown>;
    const medicoId = String(created.id ?? '').trim();
    if (medicoId) {
      const enRespuesta = especialidadesIdsDesdeRegistro(created.especialidades);
      const faltantes = espIds.filter((id) => !enRespuesta.includes(String(id)));

      let detalle = created;
      if (faltantes.length > 0) {
        const assign = await asegurarEspecialidadesEnMedico(medicoId, faltantes);
        if (!assign.ok) {
          return NextResponse.json(
            {
              message: formatBackendErrorMessage(
                assign.body,
                'El médico se creó pero no todas las especialidades quedaron en la base.'
              ),
              medico_id: medicoId,
              especialidades: espIds,
              medico: created,
            },
            { status: assign.status >= 400 ? assign.status : 502 }
          );
        }
        if (assign.body && typeof assign.body === 'object' && !Array.isArray(assign.body)) {
          detalle = assign.body as Record<string, unknown>;
        }
      }

      const nombresNest = nombresEspecialidadesDesdeRegistro(detalle.especialidades);
      const nombres =
        nombresNest.length > 0
          ? nombresNest.join(', ')
          : nombresEspecialidadPorIds(
              espIds.map(String),
              CATALOGO_ESPECIALIDAD_DEFAULT
            ).join(', ');

      await guardarEspecialidadOverlay(medicoId, dni, nombres, String(espIds[0]));

      return NextResponse.json(
        {
          ...detalle,
          id: medicoId,
          especialidad: nombres,
          especialidad_id: String(espIds[0]),
          especialidades_ids: espIds,
          especialidades: detalle.especialidades ?? espIds.map((id) => ({ id })),
        },
        { status }
      );
    }
  }

  return NextResponse.json(responseBody, { status });
}
