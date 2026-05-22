import { NextResponse } from 'next/server';
import { getBackendMedicoBase } from '@/lib/backendOrigin';
import { asignarEspecialidadAMedicoEnBackend } from '@/lib/medicoEspecialidadProxy';
import {
  especialidadIdAsignableEnBd,
  especialidadIdParaApi,
  especialidadesNumericasParaNest,
  nombresEspecialidadesDesdeRegistro,
} from '@/lib/especialidadApi';
import { guardarEspecialidadOverlay } from '@/lib/medicoEspecialidadOverlay';
import { formatBackendErrorMessage } from '@/lib/backendSync';

type RouteParams = { params: Promise<{ id: string }> };

async function proxyMedicoById(
  method: 'GET' | 'PATCH' | 'DELETE',
  id: string,
  body?: unknown
): Promise<NextResponse> {
  const encId = encodeURIComponent(id.trim());
  const base = getBackendMedicoBase();
  const targets = [`${base}/${encId}`, `${base}/${encId}/`];

  let lastStatus = 502;
  let lastBody: unknown = { message: 'No se pudo conectar con el servicio de médicos' };

  for (const target of targets) {
    try {
      const init: RequestInit = {
        method,
        cache: 'no-store',
        signal: AbortSignal.timeout(14_000),
        headers: { accept: 'application/json' },
      };
      if (method === 'PATCH') {
        init.headers = { ...init.headers, 'Content-Type': 'application/json' };
        init.body = JSON.stringify(body ?? {});
      }

      const res = await fetch(target, init);
      const contentType = res.headers.get('content-type') || '';

      if (res.status === 204) {
        return new NextResponse(null, { status: 204 });
      }

      const responseBody = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(responseBody, { status: res.status });
      }
      lastStatus = res.status;
      lastBody = responseBody;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: 'No se pudo conectar con el servicio de médicos',
        ...(process.env.NODE_ENV === 'development' && {
          detail: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

/** GET `/api/medico/{id}` — obtener un médico por ID. */
export async function GET(_req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de médico requerido' }, { status: 400 });
  }
  return proxyMedicoById('GET', id);
}

/** PATCH `/api/medico/{id}` — actualizar datos del médico. */
export async function PATCH(req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de médico requerido' }, { status: 400 });
  }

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

  const espNombre =
    typeof record?.especialidad === 'string' ? record.especialidad.trim() : '';
  const dni = String(record?.numero_documento ?? record?.dni ?? '').trim();
  const espIdsArr = record
    ? (() => {
        const raw = record.especialidades ?? record.especialidadesIds;
        if (Array.isArray(raw)) {
          return especialidadesNumericasParaNest(raw);
        }
        const legacy = especialidadIdParaApi(record.especialidad_id ?? record.especialidadId ?? '');
        return legacy && especialidadIdAsignableEnBd(legacy) ? [Number(legacy)] : [];
      })()
    : [];

  const nestBody = record
    ? (() => {
        const copy = { ...record };
        delete copy.especialidad;
        delete copy.especialidad_id;
        delete copy.especialidadId;
        delete copy.especialidadesIds;
        if (espIdsArr.length > 0) {
          copy.especialidades = espIdsArr;
        }
        return copy;
      })()
    : body;

  const res = await proxyMedicoById('PATCH', id, nestBody);
  if (!res.ok) return res;

  const resBody = await res.json().catch(() => ({}));

  if (espIdsArr.length > 0) {
    for (const espId of espIdsArr) {
      const assign = await asignarEspecialidadAMedicoEnBackend(id, String(espId));
      if (!assign.ok) {
        return NextResponse.json(
          {
            message: formatBackendErrorMessage(
              assign.body,
              'Datos del médico actualizados, pero no se pudieron asignar todas las especialidades.'
            ),
            medico: resBody,
          },
          { status: assign.status >= 400 ? assign.status : 502 }
        );
      }
    }
  }

  const nombresEsp =
    nombresEspecialidadesDesdeRegistro(
      resBody && typeof resBody === 'object' && !Array.isArray(resBody)
        ? (resBody as Record<string, unknown>).especialidades
        : undefined
    ).join(', ') || espNombre;

  if (nombresEsp || espIdsArr.length > 0) {
    await guardarEspecialidadOverlay(
      id.trim(),
      dni,
      nombresEsp,
      espIdsArr.length > 0 ? String(espIdsArr[0]) : undefined
    );
    const merged =
      resBody && typeof resBody === 'object' && !Array.isArray(resBody)
        ? {
            ...(resBody as Record<string, unknown>),
            especialidad: nombresEsp,
            especialidad_id: espIdsArr[0] != null ? String(espIdsArr[0]) : undefined,
            especialidades_ids: espIdsArr,
          }
        : { id: id.trim(), especialidad: nombresEsp };
    return NextResponse.json(merged, { status: res.status });
  }

  return NextResponse.json(resBody, { status: res.status });
}

/** DELETE `/api/medico/{id}` — eliminar un médico. */
export async function DELETE(_req: Request, { params }: RouteParams) {
  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ message: 'ID de médico requerido' }, { status: 400 });
  }
  return proxyMedicoById('DELETE', id);
}
