/**
 * Normalización de respuestas GET evolucion-clinica/dni/… (array, { data }, duplicados).
 */

export type EvolucionApiItem = {
  id?: string | null;
  id_evolucion?: string;
  codigo_historia?: string | null;
  dni_paciente?: string;
  fecha_hora?: string;
  medico_id?: string;
  medico?: string;
  area_procedencia?: string;
  areaProcedencia?: string;
  tipo_atencion?: string;
  tipoAtencion?: string;
  sintomas?: string;
  subjetivo?: string;
  hallazgos?: string;
  objetivo?: string;
  diagnostico?: string;
  evaluacion?: string;
  tratamiento?: string;
  plan?: string;
  observaciones?: string;
};

function strCampo(v: unknown): string | undefined {
  if (v == null) return undefined;
  const s = String(v).trim();
  return s.length ? s : undefined;
}

function anioDesdeTexto(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = raw.match(/(?:HC|EV)-(\d{4})-/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function normalizarFechaHoraBackend(
  rawFecha: unknown,
  codigoHistoria: unknown,
  idEvolucion: unknown
): string | undefined {
  const fecha = strCampo(rawFecha);
  if (!fecha) return undefined;
  const m = fecha.match(/^(\d{4})(-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?)$/);
  if (!m) return fecha;

  const year = Number(m[1]);
  if (Number.isFinite(year) && year >= 1900) return fecha;

  const inferido =
    anioDesdeTexto(strCampo(codigoHistoria)) ??
    anioDesdeTexto(strCampo(idEvolucion)) ??
    new Date().getFullYear();

  return `${String(inferido).padStart(4, '0')}${m[2]}`;
}

/** Une `_id` de Mongo u otros alias al campo `id` que usa el front. */
export function normalizarItemEvolucionApi(raw: unknown): EvolucionApiItem {
  if (!raw || typeof raw !== 'object') return {};
  const o = raw as Record<string, unknown>;
  const idBruto = o.id ?? o._id;
  const id =
    idBruto != null &&
    String(idBruto).trim() !== '' &&
    String(idBruto).toLowerCase() !== 'null' &&
    String(idBruto).toLowerCase() !== 'undefined'
      ? String(idBruto)
      : undefined;

  return {
    id,
    id_evolucion: strCampo(o.id_evolucion),
    codigo_historia: strCampo(o.codigo_historia),
    dni_paciente: strCampo(o.dni_paciente),
    fecha_hora: normalizarFechaHoraBackend(o.fecha_hora, o.codigo_historia, o.id_evolucion ?? o.id),
    medico_id: strCampo(o.medico_id),
    medico: strCampo(o.medico),
    area_procedencia: strCampo(o.area_procedencia ?? o.areaProcedencia),
    areaProcedencia: strCampo(o.areaProcedencia),
    tipo_atencion: strCampo(o.tipo_atencion ?? o.tipoAtencion),
    tipoAtencion: strCampo(o.tipoAtencion),
    sintomas: strCampo(o.sintomas),
    subjetivo: strCampo(o.subjetivo),
    hallazgos: strCampo(o.hallazgos),
    objetivo: strCampo(o.objetivo),
    diagnostico: strCampo(o.diagnostico),
    evaluacion: strCampo(o.evaluacion),
    tratamiento: strCampo(o.tratamiento),
    plan: strCampo(o.plan),
    observaciones: strCampo(o.observaciones),
  };
}

export type EvolucionPostPayload = {
  codigo_historia: string;
  dni_paciente: string;
  id_evolucion: string;
  fecha_hora: string;
  medico_id: string;
  area_procedencia: string;
  tipo_atencion: string;
  sintomas: string;
  hallazgos: string;
  diagnostico: string;
  tratamiento: string;
  observaciones: string;
};

/** Fila lista para fusionar tras POST (eco del servidor + payload enviado). */
export function evolucionItemDesdePostRespuesta(
  payload: EvolucionPostPayload,
  respuesta: unknown
): EvolucionApiItem {
  const echo = normalizarItemEvolucionApi(respuesta);
  return {
    ...echo,
    id: echo.id,
    id_evolucion: echo.id_evolucion || payload.id_evolucion,
    codigo_historia: echo.codigo_historia || payload.codigo_historia,
    dni_paciente: echo.dni_paciente || payload.dni_paciente,
    fecha_hora: echo.fecha_hora || payload.fecha_hora,
    medico_id: echo.medico_id || payload.medico_id,
    area_procedencia: echo.area_procedencia || payload.area_procedencia,
    tipo_atencion: echo.tipo_atencion || payload.tipo_atencion,
    sintomas: echo.sintomas || payload.sintomas,
    hallazgos: echo.hallazgos || payload.hallazgos,
    diagnostico: echo.diagnostico || payload.diagnostico,
    tratamiento: echo.tratamiento || payload.tratamiento,
    observaciones:
      echo.observaciones !== undefined && echo.observaciones !== ''
        ? echo.observaciones
        : payload.observaciones,
  };
}

/**
 * Formato canónico correlativo EV-0001, EV-0002, …
 * Acepta legacy EV-YYYY-NNNN (usa solo el número final como correlativo).
 */
export function normalizarCodigoEvolucion(raw: string | null | undefined): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const legacy = s.match(/^EV-(\d{4})-(\d+)$/i);
  if (legacy) return `EV-${legacy[2].padStart(4, '0')}`;
  const simple = s.match(/^EV-(\d+)$/i);
  if (simple) return `EV-${simple[1].padStart(4, '0')}`;
  return null;
}

/** Año del código EV tomado de los ítems; si no hay ninguno, año actual. */
export function inferAnioCodigoEvolucionDesdeItems(items: EvolucionApiItem[]): number {
  const fallback = new Date().getFullYear();
  for (const it of items) {
    const rawEv = String(it.id_evolucion ?? '').trim();
    const m = rawEv.match(/^EV-(\d{4})-\d+$/i);
    if (m) return Number(m[1]);
    const rawId = String(it.id ?? '').trim();
    const m2 = rawId.match(/^EV-(\d{4})-\d+$/i);
    if (m2) return Number(m2[1]);
  }
  return fallback;
}

/** Etiquetas EV-AAAA-0001 … EV-AAAA-NNNN en el orden del array (p. ej. ya ordenado por fecha). */
export function etiquetasEvolucionConsecutivas(count: number, year: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return `EV-${year}-${String(n).padStart(4, '0')}`;
  });
}

/** Número correlativo (1, 2, 3…) a partir de ítem API/store-normalizado. */
export function secuenciaDesdeItemEvolucion(it: EvolucionApiItem): number | null {
  const ev =
    normalizarCodigoEvolucion(it.id_evolucion) ?? normalizarCodigoEvolucion(String(it.id ?? ''));
  if (!ev) return null;
  const m = ev.match(/^EV-(\d{4})$/i);
  return m ? Number(m[1]) : null;
}

/**
 * Ordena por número de evaluación (EV-0001, EV-0002, EV-0003...).
 * Mantiene el id_evolucion original cuando ya existe; solo completa faltantes.
 */
export function renumerarEvolucionesCorrelativoUi(items: EvolucionApiItem[]): EvolucionApiItem[] {
  const sorted = [...items].sort((a, b) => {
    const sa = secuenciaDesdeItemEvolucion(a);
    const sb = secuenciaDesdeItemEvolucion(b);
    if (sa != null && sb != null && sa !== sb) return sa - sb;
    if (sa != null && sb == null) return -1;
    if (sa == null && sb != null) return 1;
    const aMs = a.fecha_hora ? new Date(a.fecha_hora).getTime() : 0;
    const bMs = b.fecha_hora ? new Date(b.fecha_hora).getTime() : 0;
    return aMs - bMs;
  });
  let next = 1;
  return sorted.map((item) => {
    const existente =
      normalizarCodigoEvolucion(item.id_evolucion) ?? normalizarCodigoEvolucion(String(item.id ?? ''));
    if (existente) {
      const n = secuenciaDesdeItemEvolucion({ ...item, id_evolucion: existente });
      if (n != null && n >= next) next = n + 1;
      return { ...item, id_evolucion: existente };
    }
    const asignado = `EV-${String(next).padStart(4, '0')}`;
    next += 1;
    return { ...item, id_evolucion: asignado };
  });
}

/**
 * Siguiente correlativo disponible sin saltos:
 * si hay huecos (EV-0001, EV-0002, EV-0004) devuelve EV-0003.
 * si no hay huecos (EV-0001..EV-000N) devuelve EV-(N+1).
 */
export function siguienteCodigoEvolucionConsecutivo(items: EvolucionApiItem[]): string {
  const usados = new Set<number>();
  for (const it of items) {
    const n = secuenciaDesdeItemEvolucion(it);
    if (n != null && n > 0) usados.add(n);
  }
  let siguiente = 1;
  while (usados.has(siguiente)) {
    siguiente += 1;
  }
  return `EV-${String(siguiente).padStart(4, '0')}`;
}

/**
 * Siguiente id para persistencia en backend: max(EV existentes) + 1.
 * Evita sobrescribir si el servidor ya tiene saltos legacy (ej. EV-0001, EV-0003).
 */
export function siguienteCodigoEvolucionParaPost(items: EvolucionApiItem[]): string {
  let max = 0;
  for (const it of items) {
    const n = secuenciaDesdeItemEvolucion(it);
    if (n != null && n > max) max = n;
  }
  return `EV-${String(max + 1).padStart(4, '0')}`;
}

function len(v: unknown): number {
  return String(v ?? '').trim().length;
}

/** Une varias filas del mismo EV en una sola, eligiendo el valor más completo por campo. */
export function unirFilasMismoCodigoEvolucion(grupo: EvolucionApiItem[]): EvolucionApiItem {
  if (grupo.length === 0) return {};
  if (grupo.length === 1) return { ...grupo[0] };

  const pick = (a: unknown, b: unknown): string | undefined => {
    const sa = String(a ?? '').trim();
    const sb = String(b ?? '').trim();
    if (sb.length > sa.length) return sb || undefined;
    if (sa.length > 0) return sa;
    return sb || undefined;
  };

  const sorted = [...grupo].sort((a, b) => len(b.fecha_hora) - len(a.fecha_hora));
  const evCanon =
    normalizarCodigoEvolucion(sorted[0].id_evolucion) ??
    normalizarCodigoEvolucion(String(sorted[0].id ?? '')) ??
    '';

  const merged = sorted.slice(1).reduce(
    (acc, cur) =>
      ({
        id: pick(acc.id, cur.id),
        id_evolucion: evCanon,
        codigo_historia: pick(acc.codigo_historia, cur.codigo_historia),
        dni_paciente: pick(acc.dni_paciente, cur.dni_paciente),
        fecha_hora: pick(acc.fecha_hora, cur.fecha_hora),
        medico_id: pick(acc.medico_id, cur.medico_id),
        medico: pick(acc.medico, cur.medico),
        area_procedencia: pick(acc.area_procedencia, cur.area_procedencia),
        areaProcedencia: pick(acc.areaProcedencia, cur.areaProcedencia),
        tipo_atencion: pick(acc.tipo_atencion, cur.tipo_atencion),
        tipoAtencion: pick(acc.tipoAtencion, cur.tipoAtencion),
        sintomas: pick(acc.sintomas, cur.sintomas),
        subjetivo: pick(acc.subjetivo, cur.subjetivo),
        hallazgos: pick(acc.hallazgos, cur.hallazgos),
        objetivo: pick(acc.objetivo, cur.objetivo),
        diagnostico: pick(acc.diagnostico, cur.diagnostico),
        evaluacion: pick(acc.evaluacion, cur.evaluacion),
        tratamiento: pick(acc.tratamiento, cur.tratamiento),
        plan: pick(acc.plan, cur.plan),
        observaciones: pick(acc.observaciones, cur.observaciones),
      }) as EvolucionApiItem,
    { ...sorted[0] }
  );

  return { ...merged, id_evolucion: evCanon || merged.id_evolucion };
}

/**
 * Colapsa filas que comparten el mismo código EV (aunque difieran fecha o vengan BD+local duplicado).
 * Sin código EV reconocible, delega en dedupe por id/fecha.
 */
export function dedupeMismaEvolucionUnirCampos(items: EvolucionApiItem[]): EvolucionApiItem[] {
  const conEv: EvolucionApiItem[] = [];
  const sinEv: EvolucionApiItem[] = [];
  for (const it of items) {
    const ev =
      normalizarCodigoEvolucion(it.id_evolucion) ?? normalizarCodigoEvolucion(String(it.id ?? ''));
    if (ev) {
      conEv.push({ ...it, id_evolucion: ev });
    } else {
      sinEv.push(it);
    }
  }
  const porEv = new Map<string, EvolucionApiItem[]>();
  for (const it of conEv) {
    const k = normalizarCodigoEvolucion(it.id_evolucion)!;
    if (!porEv.has(k)) porEv.set(k, []);
    porEv.get(k)!.push(it);
  }
  const unidos: EvolucionApiItem[] = Array.from(porEv.values()).map((grupo) => {
    grupo.sort((a, b) => len(b.fecha_hora) - len(a.fecha_hora));
    return unirFilasMismoCodigoEvolucion(grupo);
  });
  return dedupeEvolucionesPorEvYFecha([...unidos, ...sinEv]);
}

export function dedupeEvolucionesPorEvYFecha(items: EvolucionApiItem[]): EvolucionApiItem[] {
  const score = (it: EvolucionApiItem) => {
    const base = (it.codigo_historia ? 4 : 0) + (it.id ? 2 : 0) + (it.dni_paciente ? 1 : 0);
    const clinicaLen =
      len(it.sintomas) +
      len(it.subjetivo) +
      len(it.hallazgos) +
      len(it.objetivo) +
      len(it.diagnostico) +
      len(it.evaluacion) +
      len(it.tratamiento) +
      len(it.plan) +
      len(it.observaciones);
    return base + clinicaLen;
  };
  const clave = (it: EvolucionApiItem, index: number) => {
    const idDoc = String(it.id ?? '').trim();
    if (
      idDoc &&
      idDoc.toLowerCase() !== 'null' &&
      !/^EV-\d{4}-\d+$/i.test(idDoc) &&
      !/^EV-\d+$/i.test(idDoc)
    )
      return `id:${idDoc}`;
    const evNorm = normalizarCodigoEvolucion(it.id_evolucion) ?? normalizarCodigoEvolucion(String(it.id ?? ''));
    if (evNorm) {
      // Un EV es único: si backend devuelve varias filas del mismo id_evolucion
      // (por reintentos/ediciones), conservar solo la mejor fila.
      return evNorm;
    }
    const ev = String(it.id_evolucion || '').trim();
    const fh = String(it.fecha_hora || '').trim();
    if (ev && fh) return `${ev}@@${fh}`;
    if (fh) return `fh:${fh}@@${index}`;
    return `__${index}`;
  };
  const map = new Map<string, EvolucionApiItem>();
  items.forEach((it, index) => {
    const k = clave(it, index);
    const prev = map.get(k);
    if (!prev) {
      map.set(k, it);
      return;
    }
    const sPrev = score(prev);
    const sCurr = score(it);
    if (sCurr > sPrev) {
      map.set(k, it);
      return;
    }
    if (sCurr === sPrev) {
      const tPrev = prev.fecha_hora ? new Date(prev.fecha_hora).getTime() : 0;
      const tCurr = it.fecha_hora ? new Date(it.fecha_hora).getTime() : 0;
      if (tCurr >= tPrev) map.set(k, it);
    }
  });
  return Array.from(map.values());
}

function normTxt(v: unknown): string {
  return String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Colapsa filas con contenido clínico idéntico aunque tengan EV distinto. */
export function dedupeEvolucionesPorContenidoClinico(items: EvolucionApiItem[]): EvolucionApiItem[] {
  // Respetar una evolución nueva por cada id_evolucion distinto.
  // Solo colapsar registros cuando comparten el mismo EV.
  const keyOf = (it: EvolucionApiItem) =>
    [
      normTxt(it.codigo_historia),
      normTxt(it.dni_paciente),
      normalizarCodigoEvolucion(it.id_evolucion) ?? normalizarCodigoEvolucion(String(it.id ?? '')) ?? '',
      normTxt(it.medico_id || it.medico),
      normTxt(it.area_procedencia || it.areaProcedencia),
      normTxt(it.tipo_atencion || it.tipoAtencion),
      normTxt(it.sintomas || it.subjetivo),
      normTxt(it.hallazgos || it.objetivo),
      normTxt(it.diagnostico || it.evaluacion),
      normTxt(it.tratamiento || it.plan),
      normTxt(it.observaciones),
    ].join('||');

  const map = new Map<string, EvolucionApiItem>();
  for (const it of items) {
    const k = keyOf(it);
    const prev = map.get(k);
    if (!prev) {
      map.set(k, it);
      continue;
    }
    const fechaPrev = prev.fecha_hora ? new Date(prev.fecha_hora).getTime() : 0;
    const fechaCurr = it.fecha_hora ? new Date(it.fecha_hora).getTime() : 0;
    // Mismo EV+contenido: quedarse con la versión más reciente.
    if (fechaCurr >= fechaPrev) {
      map.set(k, it);
    }
  }
  return Array.from(map.values());
}

/** Fila del store local (Zustand) mapeada a la forma usada por listados de evolución. */
export function seguimientoStoreRowToEvolucionApi(
  seg: {
    id: string;
    fechaHora: string;
    medico: string;
    areaProcedencia: string;
    tipoAtencion: string;
    subjetivo: string;
    objetivo: string;
    evaluacion: string;
    plan: string;
    observaciones: string;
  },
  codigoHistoria: string,
  dni: string
): EvolucionApiItem {
  const fh = seg.fechaHora?.trim() || '';
  return {
    id_evolucion: seg.id,
    fecha_hora: fh.length === 16 ? `${fh}:00` : fh,
    medico_id: seg.medico,
    area_procedencia: seg.areaProcedencia,
    tipo_atencion: seg.tipoAtencion,
    sintomas: seg.subjetivo,
    hallazgos: seg.objetivo,
    diagnostico: seg.evaluacion,
    tratamiento: seg.plan,
    observaciones: seg.observaciones,
    codigo_historia: codigoHistoria,
    dni_paciente: dni,
  };
}

export function fusionarEvolucionesApiYExtras(
  fromApi: EvolucionApiItem[],
  extras: EvolucionApiItem[]
): EvolucionApiItem[] {
  // No colapsar por solo id_evolucion: con renumeración UI, un EV legacy repetido
  // puede representar registros distintos y debe mantenerse para verse en el listado.
  return dedupeEvolucionesPorEvYFecha([...fromApi, ...extras]);
}

export function parsearListaEvolucionApi(evolJson: unknown): EvolucionApiItem[] {
  let rawList: unknown[] = [];
  if (Array.isArray(evolJson)) {
    rawList = evolJson;
  } else if (evolJson && typeof evolJson === 'object') {
    const o = evolJson as Record<string, unknown>;
    const clavesLista = ['data', 'items', 'results', 'evoluciones', 'records', 'rows'] as const;
    for (const k of clavesLista) {
      if (Array.isArray(o[k])) {
        rawList = o[k] as unknown[];
        break;
      }
    }
    if (rawList.length === 0) {
      const pareceFila =
        typeof o.dni_paciente === 'string' ||
        typeof o.id_evolucion === 'string' ||
        (o._id != null && typeof o.fecha_hora === 'string') ||
        (o.id != null && typeof o.fecha_hora === 'string');
      if (pareceFila) {
        rawList = [evolJson];
      }
    }
  }
  const parsed = rawList
    .filter((item): item is object => !!item && typeof item === 'object')
    .map((item) => normalizarItemEvolucionApi(item));
  return dedupeEvolucionesPorEvYFecha(parsed);
}

const t = (s?: string | null) => !!(s && String(s).trim().length > 0);

/**
 * Solo filas realmente persistidas en BD: id de documento, o HC + fecha + contenido clínico.
 * Oculta stubs (ej. segundo EV sin id ni texto clínico) hasta que se guarden.
 */
export function filtrarEvolucionesPersistidasEnBd(items: EvolucionApiItem[]): EvolucionApiItem[] {
  return items.filter((item) => {
    const idRow =
      item.id != null &&
      String(item.id).trim() !== '' &&
      String(item.id).toLowerCase() !== 'null';
    const codHc = String(item.codigo_historia ?? '').trim();
    const fecha = String(item.fecha_hora ?? '').trim();
    const evCode = String(item.id_evolucion ?? '').trim();
    const idEvolucionFormateado = /^EV-\d{4}-\d+$/i.test(evCode) || /^EV-\d+$/i.test(evCode);
    const hayClinica =
      t(item.sintomas) ||
      t(item.subjetivo) ||
      t(item.hallazgos) ||
      t(item.objetivo) ||
      t(item.diagnostico) ||
      t(item.evaluacion) ||
      t(item.tratamiento) ||
      t(item.plan) ||
      t(item.observaciones);
    if (idRow) return true;
    if (codHc && fecha && hayClinica) return true;
    // EV correlativo: mostrar aunque falte fecha en API si hay médico o texto clínico
    if (idEvolucionFormateado && (fecha || hayClinica || t(item.medico_id) || t(item.medico))) return true;
    return false;
  });
}
