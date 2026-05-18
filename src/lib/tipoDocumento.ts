/**
 * Tipos de documento desde GET /api/tablas-maestras/tipo-documento
 */
export type TipoDocumentoItem = {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** Mensaje usable de errores Nest/JSON `{ message, statusCode }`. */
export function extraerMensajeErrorJson(json: unknown): string | undefined {
  if (!json || typeof json !== 'object') return undefined;
  const o = json as Record<string, unknown>;
  const m = o.message;
  if (typeof m === 'string' && m.trim()) return m.trim();
  if (Array.isArray(m) && m.length) {
    const joined = m.map((x) => String(x)).filter(Boolean).join(' ');
    return joined || undefined;
  }
  const err = o.error;
  if (typeof err === 'string' && err.trim()) return err.trim();
  return undefined;
}

export function parseTiposDocumentoApi(raw: unknown): TipoDocumentoItem[] {
  const rows = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).data)
      ? ((raw as Record<string, unknown>).data as unknown[])
      : [];

  return rows
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
    .map((item) => {
      const id = Number(item.id);
      return {
        id: Number.isFinite(id) && id > 0 ? id : 0,
        codigo: str(item.codigo).toUpperCase(),
        nombre: str(item.nombre),
        activo: item.activo !== false,
      };
    })
    .filter((t) => t.id > 0 && t.codigo)
    .sort((a, b) => {
      if (a.activo !== b.activo) return a.activo ? -1 : 1;
      return a.nombre.localeCompare(b.nombre, 'es');
    });
}

export function esCodigoDni(codigo: string): boolean {
  return codigo.trim().toUpperCase() === 'DNI';
}

/** Segmento de URL en backend de admisión según código de documento. */
export function segmentoAdmisionPorCodigo(codigo: string): string {
  const c = codigo.trim().toUpperCase();
  if (c === 'DNI') return 'dni';
  if (c === 'CE') return 'ce';
  return codigo.trim().toLowerCase();
}

/** Proxy Next.js para consultar admisión por tipo + número de documento. */
export function urlProxyAdmisionPorDocumento(codigo: string, numero: string): string {
  const enc = encodeURIComponent(numero.trim());
  const c = codigo.trim().toUpperCase();
  if (c === 'DNI') return `/api/admision/dni/${enc}`;
  if (c === 'CE') return `/api/admision/ce/${enc}`;
  return `/api/admision/doc/${segmentoAdmisionPorCodigo(codigo)}/${enc}`;
}

export function urlDirectaAdmisionPorDocumento(
  origin: string,
  codigo: string,
  numero: string
): string {
  const seg = segmentoAdmisionPorCodigo(codigo);
  return `${origin.replace(/\/+$/g, '')}/admision/${seg}/${encodeURIComponent(numero.trim())}`;
}

export function normalizarNumeroDocumento(codigo: string, numero: string): string {
  const n = numero.trim();
  return esCodigoDni(codigo) ? n.replace(/\D/g, '') : n;
}

/** Filas de lista o envoltorio `{ data }`/fila única (GET /admision, GET /api/paciente). */
export function filasDesdeRespuestaListado(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) {
    return raw.filter(
      (x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
    );
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.data)) {
      return (o.data as unknown[]).filter(
        (x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
      );
    }
    if (o.data && typeof o.data === 'object' && !Array.isArray(o.data)) {
      return [o.data as Record<string, unknown>];
    }
    const hasDoc =
      o.dni != null ||
      o.dni_paciente != null ||
      o.numero_documento != null ||
      o.numeroDocumento != null ||
      o.ce != null ||
      o.documento != null ||
      o.doc != null;
    if (hasDoc) return [o];
  }
  return [];
}

/** Busca paciente en listado GET /admision (fallback). */
export function buscarPacienteEnListadoAdmision(
  raw: unknown,
  numero: string,
  tipoDocumentoId?: number,
  codigo?: string
): Record<string, unknown> | null {
  const rows = filasDesdeRespuestaListado(raw);
  const numObjetivo = codigo && esCodigoDni(codigo)
    ? numero.replace(/\D/g, '')
    : numero.trim();

  for (const row of rows) {
    const numRow = str(
      row.numero_documento ??
        row.numeroDocumento ??
        row.dni ??
        row.dni_paciente ??
        row.ce ??
        row.documento ??
        row.doc
    );
    const numCmp = codigo && esCodigoDni(codigo) ? numRow.replace(/\D/g, '') : numRow;
    if (!numCmp || numCmp !== numObjetivo) continue;

    if (tipoDocumentoId != null && tipoDocumentoId > 0) {
      const tipoId = Number(row.tipo_documento_id ?? row.tipoDocumentoId);
      if (Number.isFinite(tipoId) && tipoId > 0 && tipoId !== tipoDocumentoId) continue;
    }

    return row;
  }
  return null;
}

export function etiquetaTipoDocumento(tipos: TipoDocumentoItem[], codigo: string): string {
  const t = tipos.find((x) => x.codigo === codigo.trim().toUpperCase());
  return t?.nombre ?? codigo;
}

/** Unifica respuesta de GET admisión (envoltorio `{ exists, data }` o fila directa). */
export function normalizarRespuestaAdmision(json: unknown): {
  exists: boolean;
  data: Record<string, unknown> | null;
} {
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    return { exists: false, data: null };
  }
  const o = json as Record<string, unknown>;

  const nestedKeys = ['paciente', 'admision', 'admission', 'registro', 'entity'];
  for (const k of nestedKeys) {
    const inner = o[k];
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      const innerObj = inner as Record<string, unknown>;
      if (
        innerObj.name ||
        innerObj.nombre ||
        innerObj.numero_documento ||
        innerObj.numeroDocumento ||
        innerObj.dni ||
        innerObj.ce ||
        innerObj.lastname
      ) {
        return { exists: true, data: innerObj };
      }
    }
  }

  if (o.exists === true || o.exists === 'true' || o.exists === 1) {
    const data =
      o.data && typeof o.data === 'object' && !Array.isArray(o.data)
        ? (o.data as Record<string, unknown>)
        : null;
    return { exists: !!data && Object.keys(data).length > 0, data };
  }
  if (o.exists === false || o.exists === 'false' || o.exists === 0) {
    return { exists: false, data: null };
  }
  if (o.name || o.nombre || o.numero_documento || o.numeroDocumento || o.dni || o.dni_paciente || o.ce || o.lastname) {
    return { exists: true, data: o };
  }
  return { exists: false, data: null };
}

/** Une fila anidada (`paciente`, `admision`, etc.) con el nivel superior para leer alias del backend. */
export function desanidarFilaAdmision(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...data };
  const keys = ['paciente', 'admision', 'admission', 'entity', 'row', 'registro'];
  for (const k of keys) {
    const inner = out[k];
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      Object.assign(out, inner as Record<string, unknown>);
    }
  }
  return out;
}

function nombrePacienteDesdeVariados(data: Record<string, unknown>): string {
  const p1 = str(
    data.primerNombre ??
      data.primer_nombre ??
      data.nombre_primero ??
      data.primernombre ??
      data.nombre1
  );
  const p2 = str(
    data.segundoNombre ??
      data.segundo_nombre ??
      data.nombre_segundo ??
      data.segundonombre ??
      data.nombre2
  );
  const desdePartes = [p1, p2].filter(Boolean).join(' ').trim();
  if (desdePartes) return desdePartes;
  return str(
    data.name ??
      data.nombre ??
      data.nombre_paciente ??
      data.nombrePaciente ??
      data.nombres ??
      data.fullName ??
      nombreDesdeNombreCompletoCompuesto(data)
  );
}

/** Si solo llega nombre completo sin partes: primer token(s) como nombres cuando hay apellidos aparte. */
function nombreDesdeNombreCompletoCompuesto(data: Record<string, unknown>): string {
  const nc = str(data.nombre_completo ?? data.nombreCompleto ?? '');
  if (!nc) return '';
  const apPat = str(data.apellido_paterno ?? data.apellidoPaterno ?? '');
  const apMat = str(data.apellido_materno ?? data.apellidoMaterno ?? '');
  const last = str(data.lastname ?? '');
  if (!apPat && !apMat && !last) return nc;
  const parts = nc.split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return nc;
  return parts.slice(0, -2).join(' ') || nc;
}

function direccionDesdeVariados(data: Record<string, unknown>): string {
  const linea = str(
    data.addres ??
      data.address ??
      data.direccion ??
      data.domicilio ??
      data.direccion_actual ??
      data.domicilio_actual
  );
  const extra = [data.referencia, data.distrito, data.provincia, data.departamento, data.ciudad, data.ubigeo]
    .map((x) => str(x))
    .filter(Boolean);
  if (!linea) return extra.join(', ');
  if (extra.length === 0) return linea;
  return `${linea}, ${extra.join(', ')}`;
}

function separarApellidosAdmision(
  apellidoPaternoRaw: unknown,
  apellidoMaternoRaw: unknown,
  lastnameRaw: unknown
): { apellidoPaterno: string; apellidoMaterno: string } {
  const apP = str(apellidoPaternoRaw);
  const apM = str(apellidoMaternoRaw);
  if (apP || apM) return { apellidoPaterno: apP, apellidoMaterno: apM };
  const lastname = str(lastnameRaw);
  if (!lastname) return { apellidoPaterno: '', apellidoMaterno: '' };
  const parts = lastname.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { apellidoPaterno: lastname, apellidoMaterno: '' };
  return { apellidoPaterno: parts[0], apellidoMaterno: parts.slice(1).join(' ') };
}

function normalizarGeneroUi(raw: unknown): string {
  const g = str(raw);
  if (g === 'F' || g.toLowerCase() === 'femenino') return 'Femenino';
  if (g === 'M' || g.toLowerCase() === 'masculino') return 'Masculino';
  return g;
}

function fechaIsoParaInput(raw: unknown): string {
  const s = str(raw);
  if (!s) return '';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return '';
}

/** Campos del formulario de Admisión a partir de una fila GET /admision. */
export function datosAdmisionParaFormulario(data: Record<string, unknown>) {
  const row = desanidarFilaAdmision(data);
  const apellPat = row.apellido_paterno ?? row.apellidoPaterno ?? row.ap_pat ?? row.primer_apellido;
  const apellMat = row.apellido_materno ?? row.apellidoMaterno ?? row.ap_mat ?? row.segundo_apellido ?? row.lastname2;
  const { apellidoPaterno, apellidoMaterno } = separarApellidosAdmision(apellPat, apellMat, row.lastname);
  const fechaAdm = fechaIsoParaInput(
    row.fecha ?? row.fecha_admision ?? row.fechaAdmision ?? row.created_at ?? row.createdAt
  );
  const edadRaw = row.age ?? row.edad ?? row.Edad ?? row.edad_actual ?? row.edadCalculada ?? row.anios;
  const edadParsed = Number(edadRaw);
  const edad =
    edadRaw != null &&
    String(edadRaw).trim() !== '' &&
    Number.isFinite(edadParsed)
      ? String(Math.trunc(edadParsed))
      : '';

  return {
    nombrePaciente: nombrePacienteDesdeVariados(row),
    apellidoPaterno,
    apellidoMaterno,
    genero: normalizarGeneroUi(row.genero ?? row.gender ?? row.sexo),
    fechaNacimiento: fechaIsoParaInput(
      row.birthdate ?? row.fecha_nacimiento ?? row.fechaNacimiento ?? row.fecha_naci ?? row.fechanacimiento
    ),
    edad,
    telefono: str(
      row.phone ?? row.telefono ?? row.telefono_fijo ?? row.celular ?? row.movil ?? row.telefono_celular
    ),
    email: str(row.email ?? row.correo ?? row.correo_electronico),
    direccion: direccionDesdeVariados(row),
    direccionLat: coordTexto(row.latitud ?? row.latitude ?? row.lat),
    direccionLng: coordTexto(row.longitud ?? row.longitude ?? row.lng ?? row.lon),
    ...(fechaAdm ? { fechaAdmision: fechaAdm } : {}),
  };
}

function coordTexto(raw: unknown): string {
  if (raw == null || String(raw).trim() === '') return '';
  const n = Number(raw);
  return Number.isFinite(n) ? String(n) : '';
}

/** Número de documento como lo muestra el formulario (sin re-normalizar dígitos CE/PAS/RUC aquí). */
export function numeroDocumentoDesdeFila(row: Record<string, unknown>): string {
  const r = desanidarFilaAdmision(row);
  const n = str(
    r.numero_documento ??
      r.numeroDocumento ??
      r.documento ??
      r.doc ??
      r.dni ??
      r.dni_paciente ??
      r.ce ??
      r.ruc ??
      r.pas
  );
  return n;
}

/**
 * ID del paciente para vincular en POST de admisión cuando el DTO exige paciente ya validado.
 * - Prioriza `paciente_id`, `id_paciente`, `paciente.id`, etc.
 * - Si la fila vino del listado `GET /api/paciente`, también usa el `id` de la fila como PK de paciente.
 */
export function idPacienteParaPostAdmision(
  fila: Record<string, unknown> | null | undefined,
  filaDesdeListadoPaciente: boolean
): number | null {
  if (!fila) return null;
  const r = desanidarFilaAdmision(fila);
  const n = (v: unknown): number | null => {
    const x = Number(v);
    return Number.isFinite(x) && x > 0 ? Math.trunc(x) : null;
  };

  const nestedPac =
    r.paciente && typeof r.paciente === 'object' && !Array.isArray(r.paciente)
      ? n((r.paciente as Record<string, unknown>).id)
      : null;

  const explicit =
    n(r.paciente_id) ?? n(r.pacienteId) ?? n(r.id_paciente) ?? n(r.idPaciente) ?? nestedPac;

  if (explicit != null) return explicit;
  if (filaDesdeListadoPaciente) return n(r.id);
  return null;
}

const FETCH_BACKEND_API_MS = 14_000;

async function fetchJsonBackend(
  url: string,
  init?: RequestInit,
  timeoutMessage = 'Tiempo de espera agotado al consultar el servicio'
): Promise<{ ok: boolean; status: number; json: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_BACKEND_API_MS);
  try {
    const res = await fetch(url, { ...init, cache: 'no-store', signal: controller.signal });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, json };
  } catch {
    return { ok: false, status: 502, json: { message: timeoutMessage } };
  } finally {
    clearTimeout(timer);
  }
}

export type ResultadoConsultaAdmision = {
  ok: boolean;
  status: number;
  adm: ReturnType<typeof normalizarRespuestaAdmision>;
  /** Texto del backend (ej. Nest `message`) cuando `ok` es false. */
  serverMessage?: string;
  /** Si `adm.data` provino de `GET /api/paciente` (el `id` de la fila suele ser el PK de paciente para el POST). */
  filaDesdeListadoPaciente?: boolean;
};

const admVacio = (): ReturnType<typeof normalizarRespuestaAdmision> => ({
  exists: false,
  data: null,
});

function debeAbortarPorRespuestaPaciente(ok: boolean, status: number): boolean {
  if (ok) return false;
  if (status === 404 || status === 502) return false;
  return status >= 400;
}

/** Valida paciente con GET /api/paciente/buscar-documento?tipo=&numero= (Nest). */
async function consultarPacienteDesdeApi(
  codigoDoc: string,
  numeroDoc: string,
  tipoDocumentoId: number
): Promise<ResultadoConsultaAdmision | null> {
  if (!tipoDocumentoId || tipoDocumentoId <= 0) {
    return null;
  }

  const numTrim = numeroDoc.trim();
  if (!numTrim) return null;

  const numero = esCodigoDni(codigoDoc)
    ? normalizarNumeroDocumento(codigoDoc, numTrim)
    : numTrim;

  const qs = new URLSearchParams({
    tipo: String(tipoDocumentoId),
    numero,
  });

  const r = await fetchJsonBackend(
    `/api/paciente/buscar-documento?${qs.toString()}`,
    { method: 'GET' },
    'Tiempo de espera agotado al buscar paciente por documento'
  );

  if (r.status === 404) {
    return null;
  }

  if (debeAbortarPorRespuestaPaciente(r.ok, r.status)) {
    return {
      ok: false,
      status: r.status,
      adm: admVacio(),
      serverMessage: extraerMensajeErrorJson(r.json),
      filaDesdeListadoPaciente: false,
    };
  }

  if (r.json === null || r.json === undefined) {
    return null;
  }

  const adm = normalizarRespuestaAdmision(r.json);
  if (adm.exists && adm.data) {
    return {
      ok: true,
      status: 200,
      adm,
      filaDesdeListadoPaciente: true,
    };
  }

  return null;
}

/** Consulta: 1) GET paciente/buscar-documento, 2) admisión por documento, 3) listado admisión. */
export async function consultarAdmisionPaciente(
  codigoDoc: string,
  numeroDoc: string,
  tipoDocumentoId: number,
  backendOrigin?: string
): Promise<ResultadoConsultaAdmision> {
  const desdePaciente = await consultarPacienteDesdeApi(codigoDoc, numeroDoc, tipoDocumentoId);
  if (desdePaciente !== null) return desdePaciente;

  const msgAdmision = 'Tiempo de espera agotado al consultar admisión';
  const proxyUrl = urlProxyAdmisionPorDocumento(codigoDoc, numeroDoc);
  let { ok, status, json } = await fetchJsonBackend(proxyUrl, { method: 'GET' }, msgAdmision);

  if (status === 502 && backendOrigin) {
    const directUrl = urlDirectaAdmisionPorDocumento(backendOrigin, codigoDoc, numeroDoc);
    const direct = await fetchJsonBackend(directUrl, { method: 'GET' }, msgAdmision);
    ok = direct.ok;
    status = direct.status;
    json = direct.json;
  }

  const admDoc = normalizarRespuestaAdmision(json);
  if (admDoc.exists && admDoc.data) {
    return { ok: true, status: 200, adm: admDoc, filaDesdeListadoPaciente: false };
  }

  if (!ok && status !== 404) {
    return {
      ok,
      status,
      adm: admDoc,
      serverMessage: extraerMensajeErrorJson(json),
      filaDesdeListadoPaciente: false,
    };
  }

  try {
    const list = await fetchJsonBackend('/api/admision', { method: 'GET' }, msgAdmision);
    if (!list.ok && list.status >= 500 && list.status !== 502) {
      return {
        ok: false,
        status: list.status,
        adm: admVacio(),
        serverMessage: extraerMensajeErrorJson(list.json),
        filaDesdeListadoPaciente: false,
      };
    }
    if (list.ok) {
      const row = buscarPacienteEnListadoAdmision(list.json, numeroDoc, tipoDocumentoId, codigoDoc);
      if (row) {
        return {
          ok: true,
          status: 200,
          adm: { exists: true, data: row },
          filaDesdeListadoPaciente: false,
        };
      }
    }
  } catch {
    /* sin listado */
  }

  return {
    ok: false,
    status: status === 404 ? 404 : !ok ? status : 404,
    adm: { exists: false, data: null },
    filaDesdeListadoPaciente: false,
  };
}

/** Texto listo para mostrar al usuario al fallar la validación por DNI/documento. */
export function mensajeUsuarioValidacionDocumento(status: number, serverMessage?: string): string {
  if (status === 502 && !serverMessage?.trim()) {
    return 'El servidor no respondió a tiempo. Intente de nuevo en unos segundos.';
  }
  const base = serverMessage?.trim()
    ? `Error del servidor (${status}): ${serverMessage.trim()}`
    : `No se pudo validar el documento (código ${status}).`;
  const low = `${serverMessage ?? ''}`.toLowerCase();
  if (
    low.includes('no existe la relación') ||
    (low.includes('relation') && low.includes('does not exist')) ||
    (low.includes('admision') && (low.includes('does not exist') || low.includes('no existe')))
  ) {
    return `${base}\n\nPista: en PostgreSQL no existe la tabla o esquema que consulta el backend (p. ej. "molirie.admision"). Debe crear la tabla o ejecutar migraciones TypeORM/SQL; hasta entonces la validación por DNI seguirá fallando.`;
  }
  const mensajeGenerico =
    !serverMessage?.trim() ||
    low === 'internal server error' ||
    low === 'error interno del servidor';
  if (status >= 500 && mensajeGenerico) {
    return `${base}\n\nEl frontend solo puede rellenar Admisión cuando el backend responde 200 y trae datos del paciente (GET /api/paciente con lista/objeto válido o GET de admisión). Un 500 no devuelve filas: debe corregirse en NestJS/PostgreSQL (logs del servidor); no basta con cambiar la vista en React.`;
  }
  return base;
}

export function extraerFilaAdmisionDeRespuesta(json: unknown): Record<string, unknown> | null {
  const adm = normalizarRespuestaAdmision(json);
  return adm.exists && adm.data ? adm.data : null;
}
