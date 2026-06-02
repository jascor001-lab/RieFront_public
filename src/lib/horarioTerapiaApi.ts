import { fetchApi } from '@/lib/clientFetch';
import { formatBackendErrorMessage } from '@/lib/backendSync';
import {
  DIAS_SEMANA_ATENCION,
  contarDiasActivos,
  horasCompartidasDesdeHorarioDias,
  normalizarHorarioDias,
  type HorarioDiaAtencion,
} from '@/lib/planHorarioAtencion';
import { planConHorarioNormalizado, type PlanIntervencion } from '@/lib/planIntervencionSync';

export type HorarioTerapiaPostBody = {
  terapia_id: number;
  medico_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  hora_inicio: string;
  hora_fin: string;
  dias_semana: string[];
  sesiones_semana: number;
};

export type ResultadoCrearHorarioTerapia = {
  ok: boolean;
  skipped?: boolean;
  message?: string;
  horarioId?: string;
};

function trim(s: string | undefined) {
  return String(s ?? '').trim();
}

/** ID numérico Nest para `terapia_id`. */
export function terapiaIdParaHorarioApi(terapiaEspecificaId: string): number | null {
  const s = trim(terapiaEspecificaId);
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  const m = s.match(/^ref-(\d+)$/i);
  if (m) return Number(m[1]);
  return null;
}

function normalizarHoraApi(h: string, fallback: string): string {
  const t = trim(h);
  if (!t) return fallback;
  const m = t.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return fallback;
  const hh = String(Math.min(23, Math.max(0, Number(m[1])))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, Number(m[2])))).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function diasSemanaLabelsDesdeHorario(horarioDias: HorarioDiaAtencion[]): string[] {
  const labels: string[] = [];
  for (const d of normalizarHorarioDias(horarioDias)) {
    const item = DIAS_SEMANA_ATENCION.find((x) => x.iso === d.diaSemana);
    if (item?.label) labels.push(item.label);
  }
  return labels;
}

export function buildHorarioTerapiaPostBody(plan: PlanIntervencion): HorarioTerapiaPostBody | null {
  const p = planConHorarioNormalizado(plan);
  const terapiaId = terapiaIdParaHorarioApi(p.terapiaEspecificaId);
  if (terapiaId == null) return null;
  const medicoId = trim(p.terapeutaId);
  if (!medicoId) return null;

  const horarioDias = p.horarioDias ?? [];
  const { horaInicio, horaFin } = horasCompartidasDesdeHorarioDias(horarioDias, {
    horaInicio: p.horaInicio,
    horaFin: p.horaFin,
  });

  return {
    terapia_id: terapiaId,
    medico_id: medicoId,
    fecha_inicio: trim(p.fechaInicio),
    fecha_fin: trim(p.fechaFin),
    hora_inicio: normalizarHoraApi(horaInicio, '08:00'),
    hora_fin: normalizarHoraApi(horaFin, '09:00'),
    dias_semana: diasSemanaLabelsDesdeHorario(horarioDias),
    sesiones_semana: contarDiasActivos(horarioDias),
  };
}

function idDesdeRespuesta(json: unknown): string | undefined {
  if (!json || typeof json !== 'object') return undefined;
  const o = json as Record<string, unknown>;
  const raw = o.id ?? o.id_horario ?? o.horario_id ?? o.horarioTerapiaId;
  if (raw == null || raw === '') return undefined;
  return String(raw);
}

/** POST `/api/horario-terapia` — persiste el paso Horario en Nest. */
export async function crearHorarioTerapiaEnBd(
  plan: PlanIntervencion
): Promise<ResultadoCrearHorarioTerapia> {
  const body = buildHorarioTerapiaPostBody(plan);
  if (!body) {
    return {
      ok: true,
      skipped: true,
      message:
        'Horario guardado solo en este equipo (falta terapia o terapeuta vinculados al servidor). Complete ambos en Terapia/Horario.',
    };
  }

  const res = await fetchApi('/api/horario-terapia', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      message: formatBackendErrorMessage(
        json,
        `No se pudo guardar el horario en el servidor (código ${res.status}).`
      ),
    };
  }

  return {
    ok: true,
    horarioId: idDesdeRespuesta(json),
    message: 'Horario registrado en el servidor.',
  };
}
