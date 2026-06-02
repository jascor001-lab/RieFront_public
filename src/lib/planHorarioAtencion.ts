/** Horario de atención por días específicos (plan de intervención). */

export type HorarioDiaAtencion = {
  /** 1 = lunes … 7 = domingo (ISO). */
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
};

export const DIAS_SEMANA_ATENCION = [
  { iso: 1, corto: 'Lun', label: 'Lunes' },
  { iso: 2, corto: 'Mar', label: 'Martes' },
  { iso: 3, corto: 'Mié', label: 'Miércoles' },
  { iso: 4, corto: 'Jue', label: 'Jueves' },
  { iso: 5, corto: 'Vie', label: 'Viernes' },
  { iso: 6, corto: 'Sáb', label: 'Sábado' },
  { iso: 7, corto: 'Dom', label: 'Domingo' },
] as const;

export function horarioDiaVacio(diaSemana: number): HorarioDiaAtencion {
  return { diaSemana, horaInicio: '', horaFin: '' };
}

export function normalizarHorarioDias(raw: unknown): HorarioDiaAtencion[] {
  if (!Array.isArray(raw)) return [];
  const out: HorarioDiaAtencion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const dia = Number(o.diaSemana ?? o.dia_semana);
    if (dia < 1 || dia > 7) continue;
    out.push({
      diaSemana: dia,
      horaInicio: String(o.horaInicio ?? o.hora_inicio ?? '').trim(),
      horaFin: String(o.horaFin ?? o.hora_fin ?? '').trim(),
    });
  }
  return out.sort((a, b) => a.diaSemana - b.diaSemana);
}

export function parseHorarioDiasJson(raw: string | undefined): HorarioDiaAtencion[] {
  const t = String(raw ?? '').trim();
  if (!t) return [];
  try {
    return normalizarHorarioDias(JSON.parse(t));
  } catch {
    return [];
  }
}

export function serializarHorarioDias(dias: HorarioDiaAtencion[]): string {
  return JSON.stringify(normalizarHorarioDias(dias));
}

export function obtenerHorarioDia(
  dias: HorarioDiaAtencion[],
  diaSemana: number
): HorarioDiaAtencion | undefined {
  return dias.find((d) => d.diaSemana === diaSemana);
}

export function diaSemanaActivo(dias: HorarioDiaAtencion[], diaSemana: number): boolean {
  return !!obtenerHorarioDia(dias, diaSemana);
}

/** Aplica la misma hora a todos los días seleccionados. */
export function sincronizarHorarioUnico(
  dias: HorarioDiaAtencion[],
  horaInicio: string,
  horaFin: string
): HorarioDiaAtencion[] {
  return normalizarHorarioDias(dias).map((d) => ({
    ...d,
    horaInicio,
    horaFin,
  }));
}

export function horasCompartidasDesdeHorarioDias(
  dias: HorarioDiaAtencion[],
  fallback?: { horaInicio: string; horaFin: string }
): { horaInicio: string; horaFin: string } {
  const legacy = legacyHorasDesdeHorarioDias(dias);
  if (legacy.horaInicio || legacy.horaFin) return legacy;
  return {
    horaInicio: fallback?.horaInicio ?? '09:00',
    horaFin: fallback?.horaFin ?? '10:00',
  };
}

export function alternarDiaAtencion(
  dias: HorarioDiaAtencion[],
  diaSemana: number,
  activo: boolean,
  plantilla?: { horaInicio: string; horaFin: string }
): HorarioDiaAtencion[] {
  const rest = dias.filter((d) => d.diaSemana !== diaSemana);
  if (!activo) return rest;
  const existente = obtenerHorarioDia(dias, diaSemana);
  return [
    ...rest,
    {
      diaSemana,
      horaInicio: existente?.horaInicio || plantilla?.horaInicio || '09:00',
      horaFin: existente?.horaFin || plantilla?.horaFin || '10:00',
    },
  ].sort((a, b) => a.diaSemana - b.diaSemana);
}

export function actualizarHorarioDia(
  dias: HorarioDiaAtencion[],
  diaSemana: number,
  patch: Partial<Pick<HorarioDiaAtencion, 'horaInicio' | 'horaFin'>>
): HorarioDiaAtencion[] {
  if (!diaSemanaActivo(dias, diaSemana)) return dias;
  return dias
    .map((d) => (d.diaSemana === diaSemana ? { ...d, ...patch } : d))
    .sort((a, b) => a.diaSemana - b.diaSemana);
}

/** Sincroniza campos legacy (una sola hora) desde el primer día activo. */
export function legacyHorasDesdeHorarioDias(dias: HorarioDiaAtencion[]): {
  horaInicio: string;
  horaFin: string;
} {
  const primero = normalizarHorarioDias(dias).find((d) => d.horaInicio || d.horaFin);
  return {
    horaInicio: primero?.horaInicio ?? '',
    horaFin: primero?.horaFin ?? '',
  };
}

export function contarDiasActivos(dias: HorarioDiaAtencion[]): number {
  return normalizarHorarioDias(dias).length;
}

const MESES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function parseIsoDate(iso: string): Date | null {
  const m = String(iso).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Días de la semana marcados para atención (con o sin hora cargada aún). */
export function diasSemanaSeleccionados(dias: HorarioDiaAtencion[]): number[] {
  return normalizarHorarioDias(dias).map((d) => d.diaSemana);
}

/** 1 = lunes … 7 = domingo (ISO) para una fecha YYYY-MM-DD. */
export function diaSemanaDesdeFechaIso(iso: string): number {
  const d = parseIsoDate(iso);
  if (!d) return 0;
  let dow = d.getDay();
  if (dow === 0) dow = 7;
  return dow;
}

export function esFechaConSesionTerapia(iso: string, dias: HorarioDiaAtencion[]): boolean {
  const activos = new Set(diasSemanaSeleccionados(dias));
  if (!activos.size) return false;
  return activos.has(diaSemanaDesdeFechaIso(iso));
}

/** Todas las fechas del calendario entre inicio y fin (cada día del programa). */
export function fechasCalendarioPrograma(fechaInicio: string, fechaFin: string): string[] {
  const ini = parseIsoDate(fechaInicio);
  const fin = parseIsoDate(fechaFin);
  if (!ini || !fin || fin < ini) return [];

  const out: string[] = [];
  const cur = new Date(ini);
  while (cur <= fin) {
    const y = cur.getFullYear();
    const mo = String(cur.getMonth() + 1).padStart(2, '0');
    const da = String(cur.getDate()).padStart(2, '0');
    out.push(`${y}-${mo}-${da}`);
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

/**
 * Fechas ISO (YYYY-MM-DD) entre inicio y fin inclusive, en los días de terapia seleccionados.
 * Si `maxDias` es undefined, devuelve todas las fechas del rango.
 */
export function fechasAtencionEnRango(
  fechaInicio: string,
  fechaFin: string,
  dias: HorarioDiaAtencion[],
  maxDias?: number
): string[] {
  const ini = parseIsoDate(fechaInicio);
  const fin = parseIsoDate(fechaFin);
  if (!ini || !fin || fin < ini) return [];
  const activos = new Set(
    normalizarHorarioDias(dias)
      .filter((d) => d.horaInicio && d.horaFin)
      .map((d) => d.diaSemana)
  );
  if (!activos.size) return [];

  const out: string[] = [];
  const cur = new Date(ini);
  while (cur <= fin) {
    if (maxDias != null && maxDias > 0 && out.length >= maxDias) break;
    let isoDow = cur.getDay();
    if (isoDow === 0) isoDow = 7;
    if (activos.has(isoDow)) {
      const y = cur.getFullYear();
      const mo = String(cur.getMonth() + 1).padStart(2, '0');
      const da = String(cur.getDate()).padStart(2, '0');
      out.push(`${y}-${mo}-${da}`);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

/** Total de sesiones en el programa (todas las fechas entre inicio y fin). */
export function totalSesionesPrograma(
  fechaInicio: string,
  fechaFin: string,
  dias: HorarioDiaAtencion[]
): number {
  return fechasAtencionEnRango(fechaInicio, fechaFin, dias).length;
}

export function etiquetaCortaFechaIso(iso: string): { dia: string; num: string; mes: string } {
  const d = parseIsoDate(iso);
  if (!d) return { dia: '—', num: '—', mes: '' };
  const nombres = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  return {
    dia: nombres[d.getDay()],
    num: String(d.getDate()),
    mes: MESES_CORTO[d.getMonth()],
  };
}

/** Ej.: "Lunes, Miércoles y Jueves" */
export function etiquetaDiasTerapiaSeleccionados(dias: HorarioDiaAtencion[]): string {
  const nombres = normalizarHorarioDias(dias)
    .map((d) => DIAS_SEMANA_ATENCION.find((x) => x.iso === d.diaSemana)?.label ?? '')
    .filter(Boolean);
  if (!nombres.length) return '';
  if (nombres.length === 1) return nombres[0];
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

export type HorarioDiaDetalle = {
  diaSemana: number;
  label: string;
  corto: string;
  horaInicio: string;
  horaFin: string;
};

export function listarHorarioDiasDetalle(dias: HorarioDiaAtencion[]): HorarioDiaDetalle[] {
  return normalizarHorarioDias(dias).map((d) => {
    const meta = DIAS_SEMANA_ATENCION.find((x) => x.iso === d.diaSemana);
    return {
      diaSemana: d.diaSemana,
      label: meta?.label ?? `Día ${d.diaSemana}`,
      corto: meta?.corto ?? '',
      horaInicio: d.horaInicio,
      horaFin: d.horaFin,
    };
  });
}

/** true si hay al menos dos días con horarios distintos. */
export function horarioTieneHorasDistintas(dias: HorarioDiaAtencion[]): boolean {
  const conHora = normalizarHorarioDias(dias).filter((d) => d.horaInicio && d.horaFin);
  if (conHora.length <= 1) return false;
  const ref = `${conHora[0].horaInicio}|${conHora[0].horaFin}`;
  return conHora.some((d) => `${d.horaInicio}|${d.horaFin}` !== ref);
}

export function formatearHorarioDiasTexto(dias: HorarioDiaAtencion[]): string {
  const items = listarHorarioDiasDetalle(dias);
  if (!items.length) return '';

  if (horarioTieneHorasDistintas(dias)) {
    return items
      .map((d) => {
        const hora =
          d.horaInicio && d.horaFin ? ` ${d.horaInicio}–${d.horaFin}` : '';
        return `${d.label}:${hora}`.replace(/:$/, '');
      })
      .join('; ');
  }

  const nombres = items.map((d) => d.label);
  const diasTxt =
    nombres.length <= 1
      ? nombres[0] ?? ''
      : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
  const { horaInicio, horaFin } = horasCompartidasDesdeHorarioDias(dias);
  if (horaInicio && horaFin) return `${diasTxt} · ${horaInicio}–${horaFin}`;
  return diasTxt;
}
