import { formatearFechaDdMmYyyy, normalizarFechaIso } from '@/lib/fechaPeru';
import { fetchApi } from '@/lib/clientFetch';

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

/** Id de tipo de documento desde fila de paciente o admisión. */
export function extraerTipoDocIdDeRow(row: Record<string, unknown> | null | undefined): number | null {
  if (!row) return null;
  const candidates: unknown[] = [
    row.tipo_documento_id,
    row.tipoDocumentoId,
    row.tipo_documento && typeof row.tipo_documento === 'object'
      ? (row.tipo_documento as Record<string, unknown>).id
      : undefined,
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return Math.trunc(n);
  }
  return null;
}

/** Código DNI/CE/PAS/RUC desde fila de paciente, admisión o cita. */
export function extraerCodigoTipoDocDeRow(row: Record<string, unknown> | null | undefined): string {
  if (!row) return '';
  const direct = row.tipo_documento;
  if (typeof direct === 'string' && direct.trim()) return direct.trim().toUpperCase();
  if (direct && typeof direct === 'object') {
    const codigo = (direct as Record<string, unknown>).codigo;
    if (typeof codigo === 'string' && codigo.trim()) return codigo.trim().toUpperCase();
  }
  const camel = row.tipoDocumento;
  if (typeof camel === 'string' && camel.trim()) return camel.trim().toUpperCase();
  return '';
}

/** Mapa `numero_documento` → código de tipo (DNI/CE/PAS/RUC…). */
export function mapaTipoDocumentoPorNumero(rows: Record<string, unknown>[]): Record<string, string> {
  const mapa: Record<string, string> = {};
  for (const row of rows) {
    const doc = numeroDocumentoDesdeFila(row);
    if (!doc) continue;
    const codigo = extraerCodigoTipoDocDeRow(row);
    if (codigo && !mapa[doc]) mapa[doc] = codigo;
  }
  return mapa;
}

/** GET /api/paciente → mapa de tipos por número de documento. */
export async function fetchMapaTipoDocumentoPorNumero(): Promise<Record<string, string>> {
  try {
    const res = await fetchApi('/api/paciente', { method: 'GET' });
    if (!res.ok) return {};
    const body = await res.json().catch(() => []);
    return mapaTipoDocumentoPorNumero(filasDesdeRespuestaListado(body));
  } catch {
    return {};
  }
}

/** Ajusta `tipoDocumento` en listas (citas, etc.) según el mapa del backend. */
export function aplicarTipoDocumentoDesdeMapa<T extends { dni: string; tipoDocumento?: string }>(
  items: T[],
  mapa: Record<string, string>
): T[] {
  return items.map((item) => {
    const codigoReal = mapa[item.dni.trim()];
    if (codigoReal && codigoReal !== (item.tipoDocumento || '').toUpperCase()) {
      return { ...item, tipoDocumento: codigoReal };
    }
    return item;
  });
}

/** Actualiza historias locales cuando el tipo en BD difiere del guardado en store. */
export function sincronizarTiposDocumentoEnHistorias(
  historias: { id: number; dni?: string; tipoDocumento?: string }[],
  mapa: Record<string, string>,
  updateHistoria: (id: number, patch: { tipoDocumento: string }) => void
): void {
  for (const h of historias) {
    const doc = str(h.dni);
    if (!doc) continue;
    const codigoReal = mapa[doc];
    if (codigoReal && (h.tipoDocumento || '').toUpperCase() !== codigoReal) {
      updateHistoria(h.id, { tipoDocumento: codigoReal });
    }
  }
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

const UUID_PACIENTE_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** PK de paciente en Nest: UUID string o, en APIs legacy, número. */
export function normalizarIdPaciente(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  if (!s) return null;
  if (UUID_PACIENTE_RE.test(s)) return s;
  const n = Number(s);
  if (Number.isFinite(n) && n > 0) return String(Math.trunc(n));
  return null;
}

/** Fila con datos de persona (paciente Nest o admisión). */
function filaTieneDatos(row: Record<string, unknown>): boolean {
  if (normalizarIdPaciente(row.id)) return true;
  return !!(str(row.numero_documento) || str(row.nombre) || str(row.name) || str(row.dni));
}

/** Unifica respuesta de GET admisión o buscar-documento (envoltorio o fila directa). */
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
      if (filaTieneDatos(innerObj)) {
        return { exists: true, data: { ...o, ...innerObj } };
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
  if (filaTieneDatos(o)) {
    return { exists: true, data: o };
  }
  return { exists: false, data: null };
}

/** Une fila anidada (`paciente`, `admision`, etc.) con el nivel superior. */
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

/** GET /api/paciente/buscar-documento — Nest usa `nombre`, no `name`. */
function esFilaApiPaciente(row: Record<string, unknown>): boolean {
  return str(row.nombre) !== '';
}

/** Edad en años completos según fecha de nacimiento (ISO `YYYY-MM-DD` o input date). */
export function calcularEdadDesdeFechaNacimiento(fechaIso: string): number {
  const iso = normalizarFechaNacimientoIso(fechaIso);
  if (!iso) return 0;
  const nacimiento = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(nacimiento.getTime())) return 0;
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const m = hoy.getMonth() - nacimiento.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad -= 1;
  return edad >= 0 ? edad : 0;
}

function edadDesdeFechaNacimiento(iso: string): string {
  const n = calcularEdadDesdeFechaNacimiento(iso);
  return n > 0 ? String(n) : '';
}

/** Normaliza a `YYYY-MM-DD` para inputs `type="date"` y cálculo de edad. */
export function normalizarFechaNacimientoIso(raw: unknown): string {
  return normalizarFechaIso(str(raw));
}

/** Muestra fecha como `DD/MM/YYYY` en listados (Pacientes, detalle). */
export function formatearFechaNacimientoDdMmYyyy(raw: unknown): string {
  const txt = formatearFechaDdMmYyyy(str(raw));
  return txt || '-';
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

/** Enum del backend: `masculino` | `femenino` | `no opino`. */
function normalizarGeneroParaBackend(genero: string | undefined | null): string | null {
  const g = String(genero ?? '').trim().toLowerCase();
  if (!g) return null;
  if (g.startsWith('m') || g === 'male' || g === 'hombre') return 'masculino';
  if (g.startsWith('f') || g === 'female' || g === 'mujer') return 'femenino';
  if (g.includes('no opino') || g === 'otro' || g === 'nb') return 'no opino';
  return g;
}

/** PostgreSQL `date`: enviar `YYYY-MM-DD` (input type="date" del formulario). */
function normalizarFechaNacimientoParaBackend(raw: string | undefined | null): string | null {
  const iso = normalizarFechaIso(String(raw ?? '').trim());
  return iso || null;
}

function numeroCoordenada(raw: string | undefined | null): number | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function camposViviendaYDemograficos(d: DatosPacienteFormulario): Record<string, unknown> {
  const extra: Record<string, unknown> = {};
  const genero = normalizarGeneroParaBackend(d.genero);
  if (genero) extra.genero = genero;
  const fecha = normalizarFechaNacimientoParaBackend(d.fechaNacimiento);
  if (fecha) extra.fecha_nacimiento = fecha;
  const dir = d.direccion.trim();
  if (dir) extra.vivienda_direccion = dir;
  const lat = numeroCoordenada(d.direccionLat);
  if (lat != null) extra.vivienda_latitud = lat;
  const lng = numeroCoordenada(d.direccionLng);
  if (lng != null) extra.vivienda_longitud = lng;
  return extra;
}

function fechaIsoParaInput(raw: unknown): string {
  return normalizarFechaNacimientoIso(raw);
}

/** Campos de apoderado / contacto de emergencia desde fila paciente o admisión. */
export function apoderadoDesdeFilaAdmision(row: Record<string, unknown>) {
  const r = desanidarFilaAdmision(row);
  return {
    apoderadoNombre: str(
      r.apoderado ?? r.nombre_apoderado ?? r.nombreApoderado ?? r.tutor ?? ''
    ),
    apoderadoParentesco: str(
      r.parentesco ?? r.parentesco_apoderado ?? r.parentescoApoderado ?? r.vinculo ?? ''
    ),
    celularEmergencia: str(
      r.celular_apoderado ??
        r.telefono_apoderado ??
        r.celularApoderado ??
        r.celular_emergencia ??
        r.celularEmergencia ??
        ''
    ),
  };
}

function datosDesdeApiPaciente(row: Record<string, unknown>) {
  const fechaNacimiento = fechaIsoParaInput(row.fecha_nacimiento);
  const edadParsed = Number(row.edad);
  let edad =
    row.edad != null && String(row.edad).trim() !== '' && Number.isFinite(edadParsed)
      ? String(Math.trunc(edadParsed))
      : '';
  if (!edad && fechaNacimiento) {
    edad = edadDesdeFechaNacimiento(fechaNacimiento);
  }

  const fechaAdm = fechaIsoParaInput(
    row.fecha_creacion ?? row.created_at ?? row.fecha_admision ?? row.fecha
  );

  return {
    nombrePaciente: str(row.nombre),
    apellidoPaterno: str(row.paterno),
    apellidoMaterno: str(row.materno),
    genero: normalizarGeneroUi(row.genero),
    fechaNacimiento,
    edad,
    telefono: str(row.telefono),
    email: str(row.correo),
    direccion: str(row.vivienda_direccion ?? row.direccion),
    direccionLat: coordTexto(row.vivienda_latitud ?? row.latitud),
    direccionLng: coordTexto(row.vivienda_longitud ?? row.longitud),
    ...(fechaAdm ? { fechaAdmision: fechaAdm } : {}),
    ...apoderadoDesdeFilaAdmision(row),
  };
}

function datosDesdeApiAdmision(row: Record<string, unknown>) {
  const { apellidoPaterno, apellidoMaterno } = separarApellidosAdmision(
    row.apellido_paterno,
    row.apellido_materno,
    row.lastname
  );
  const fechaAdm = fechaIsoParaInput(row.fecha ?? row.fecha_admision);
  const fechaNacimiento = fechaIsoParaInput(row.birthdate ?? row.fecha_nacimiento);
  const edadParsed = Number(row.age ?? row.edad);
  let edad =
    (row.age != null || row.edad != null) &&
    String(row.age ?? row.edad).trim() !== '' &&
    Number.isFinite(edadParsed)
      ? String(Math.trunc(edadParsed))
      : '';
  if (!edad && fechaNacimiento) {
    edad = edadDesdeFechaNacimiento(fechaNacimiento);
  }

  return {
    nombrePaciente: str(row.name),
    apellidoPaterno,
    apellidoMaterno,
    genero: normalizarGeneroUi(row.genero ?? row.gender),
    fechaNacimiento,
    edad,
    telefono: str(row.phone ?? row.telefono),
    email: str(row.email ?? row.correo),
    direccion: str(row.addres ?? row.address),
    direccionLat: coordTexto(row.latitud ?? row.latitude),
    direccionLng: coordTexto(row.longitud ?? row.longitude),
    ...(fechaAdm ? { fechaAdmision: fechaAdm } : {}),
    ...apoderadoDesdeFilaAdmision(row),
  };
}

/** Campos del formulario según el origen: paciente (buscar-documento) o admisión. */
export function datosAdmisionParaFormulario(data: Record<string, unknown>) {
  const row = desanidarFilaAdmision(data);
  if (esFilaApiPaciente(row)) {
    return datosDesdeApiPaciente(row);
  }
  return datosDesdeApiAdmision(row);
}

function coordTexto(raw: unknown): string {
  if (raw == null || String(raw).trim() === '') return '';
  const n = Number(raw);
  return Number.isFinite(n) ? String(n) : '';
}

/** Número de documento como lo muestra el formulario (sin re-normalizar dígitos CE/PAS/RUC aquí). */
export function numeroDocumentoDesdeFila(row: Record<string, unknown>): string {
  const r = desanidarFilaAdmision(row);
  return str(r.numero_documento ?? r.dni);
}

/**
 * ID del paciente para vincular en POST de admisión cuando el DTO exige paciente ya validado.
 * - Prioriza `paciente_id`, `id_paciente`, `paciente.id`, etc.
 * - Si la fila vino del listado `GET /api/paciente`, también usa el `id` de la fila como PK de paciente.
 */
export function idPacienteParaPostAdmision(
  fila: Record<string, unknown> | null | undefined,
  filaDesdeListadoPaciente: boolean
): string | null {
  if (!fila) return null;
  const r = desanidarFilaAdmision(fila);

  const nestedPac =
    r.paciente && typeof r.paciente === 'object' && !Array.isArray(r.paciente)
      ? normalizarIdPaciente((r.paciente as Record<string, unknown>).id)
      : null;

  const explicit =
    normalizarIdPaciente(r.paciente_id) ??
    normalizarIdPaciente(r.pacienteId) ??
    normalizarIdPaciente(r.id_paciente) ??
    normalizarIdPaciente(r.idPaciente) ??
    nestedPac;

  if (explicit != null) return explicit;
  if (filaDesdeListadoPaciente || esFilaApiPaciente(r)) return normalizarIdPaciente(r.id);
  return null;
}

/** ID en respuestas POST/GET de `/api/paciente` (UUID o número). */
export function extraerIdPacienteDeRespuesta(json: unknown): string | null {
  const fila = extraerFilaAdmisionDeRespuesta(json);
  if (fila) {
    const id = idPacienteParaPostAdmision(fila, true);
    if (id != null) return id;
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const o = json as Record<string, unknown>;
  const fromData =
    o.data && typeof o.data === 'object' && !Array.isArray(o.data)
      ? extraerIdPacienteDeRespuesta(o.data)
      : null;
  if (fromData != null) return fromData;
  return (
    normalizarIdPaciente(o.id) ??
    normalizarIdPaciente(o.paciente_id) ??
    normalizarIdPaciente(o.id_paciente)
  );
}

function filaPacienteMinima(
  id: string,
  datos: DatosPacienteFormulario
): Record<string, unknown> {
  const codigo = datos.tipoDocumentoCodigo.trim().toUpperCase();
  return {
    id,
    paciente_id: id,
    numero_documento: normalizarNumeroDocumento(codigo, datos.numeroDocumento),
    nombre: datos.nombrePaciente.trim(),
    paterno: datos.apellidoPaterno.trim(),
    materno: datos.apellidoMaterno.trim(),
  };
}

async function buscarPacienteEnListadoApi(
  codigoDoc: string,
  numeroDoc: string
): Promise<Record<string, unknown> | null> {
  const r = await fetchJsonBackend(
    '/api/paciente',
    { method: 'GET' },
    'Tiempo de espera agotado al listar pacientes'
  );
  if (!r.ok) return null;

  const raw = r.json;
  const rows: Record<string, unknown>[] = Array.isArray(raw)
    ? raw.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).data)
      ? ((raw as Record<string, unknown>).data as unknown[]).filter(
          (x): x is Record<string, unknown> => !!x && typeof x === 'object'
        )
      : [];

  const numNorm = normalizarNumeroDocumento(codigoDoc, numeroDoc);
  for (const row of rows) {
    const r = desanidarFilaAdmision(row);
    const doc = normalizarNumeroDocumento(codigoDoc, str(r.numero_documento ?? r.dni));
    if (doc && doc === numNorm) return r;
  }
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
    const res = await fetchApi(url, { ...init, signal: controller.signal });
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
  if (status === 404) return false;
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

/** Resultado de búsqueda solo en tabla `paciente` (validación de documento). */
export type ResultadoConsultaPaciente = {
  ok: boolean;
  status: number;
  existe: boolean;
  data: Record<string, unknown> | null;
  serverMessage?: string;
};

/**
 * Búsqueda de paciente para la pestaña Validación.
 * Solo usa GET /api/paciente/buscar-documento (no consulta admisión).
 */
export async function consultarPacientePorDocumento(
  codigoDoc: string,
  numeroDoc: string,
  tipoDocumentoId: number
): Promise<ResultadoConsultaPaciente> {
  if (!tipoDocumentoId || tipoDocumentoId <= 0) {
    return {
      ok: false,
      status: 400,
      existe: false,
      data: null,
      serverMessage: 'Seleccione un tipo de documento válido.',
    };
  }

  const numTrim = numeroDoc.trim();
  if (!numTrim) {
    return {
      ok: false,
      status: 400,
      existe: false,
      data: null,
      serverMessage: 'Ingrese el número de documento.',
    };
  }

  const desdePaciente = await consultarPacienteDesdeApi(codigoDoc, numTrim, tipoDocumentoId);
  if (desdePaciente !== null) {
    if (!desdePaciente.ok) {
      return {
        ok: false,
        status: desdePaciente.status,
        existe: false,
        data: null,
        serverMessage: desdePaciente.serverMessage,
      };
    }
    return {
      ok: true,
      status: 200,
      existe: desdePaciente.adm.exists,
      data: desdePaciente.adm.data ?? null,
    };
  }

  return {
    ok: true,
    status: 404,
    existe: false,
    data: null,
  };
}

/** Consulta: 1) GET paciente/buscar-documento, 2) admisión por documento, 3) listado admisión. */
export async function consultarAdmisionPaciente(
  codigoDoc: string,
  numeroDoc: string,
  tipoDocumentoId: number
): Promise<ResultadoConsultaAdmision> {
  const desdePaciente = await consultarPacienteDesdeApi(codigoDoc, numeroDoc, tipoDocumentoId);
  if (desdePaciente !== null) return desdePaciente;

  const msgAdmision = 'Tiempo de espera agotado al consultar admisión';
  const proxyUrl = urlProxyAdmisionPorDocumento(codigoDoc, numeroDoc);
  const { ok, status, json } = await fetchJsonBackend(proxyUrl, { method: 'GET' }, msgAdmision);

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
  if (status === 502) {
    return 'No hay conexión con la base de datos. No se puede validar ni registrar pacientes en este momento.';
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

export type DatosPacienteFormulario = {
  tipoDocumentoId: number;
  tipoDocumentoCodigo: string;
  numeroDocumento: string;
  nombrePaciente: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  genero: string;
  fechaNacimiento: string;
  edad: string;
  telefono: string;
  email: string;
  direccion: string;
  direccionLat?: string;
  direccionLng?: string;
};

/** Cuerpo POST para `POST /api/paciente` — columnas de la tabla `paciente` en PostgreSQL. */
export function buildPacientePostPayload(d: DatosPacienteFormulario): Record<string, unknown> {
  const codigo = d.tipoDocumentoCodigo.trim().toUpperCase();
  const numero = normalizarNumeroDocumento(codigo, d.numeroDocumento);

  return {
    tipo_documento_id: d.tipoDocumentoId,
    numero_documento: numero,
    nombre: d.nombrePaciente.trim(),
    paterno: d.apellidoPaterno.trim(),
    materno: d.apellidoMaterno.trim(),
    telefono: d.telefono.trim() || null,
    correo: d.email.trim() || null,
    ...camposViviendaYDemograficos(d),
  };
}

/** Cuerpo PATCH para actualizar demografía y vivienda de un paciente existente. */
export function buildPacientePatchPayload(d: DatosPacienteFormulario): Record<string, unknown> {
  return {
    telefono: d.telefono.trim() || null,
    correo: d.email.trim() || null,
    ...camposViviendaYDemograficos(d),
  };
}

async function actualizarPacienteEnBackend(
  idPaciente: string,
  datos: DatosPacienteFormulario
): Promise<void> {
  const payload = buildPacientePatchPayload(datos);
  const tieneDatos = Object.values(payload).some((v) => v != null && v !== '');
  if (!tieneDatos) return;

  const res = await fetchJsonBackend(
    `/api/paciente/${encodeURIComponent(idPaciente)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Tiempo de espera agotado al actualizar paciente'
  );

  if (!res.ok) {
    const msg =
      extraerMensajeErrorJson(res.json) ?? `No se pudo actualizar el paciente (código ${res.status}).`;
    throw new Error(msg);
  }
}

/** Cuerpo POST para `POST /admision` — solo campos que Nest acepta (evita 400/500 por props extra). */
export function buildAdmisionPostPayload(
  idPaciente: string,
  fechaAdmision: string
): Record<string, unknown> {
  const fecha = fechaAdmision.trim() || new Date().toISOString().slice(0, 10);
  return {
    paciente_id: idPaciente,
    fecha_admision: fecha,
  };
}

export type ResultadoGuardarAdmision = {
  pacienteRegistrado: boolean;
  admisionRegistrada: boolean;
  idPaciente: string | null;
};

/** Reduce el body de admisión a lo que Nest acepta (evita 400 por propiedades desconocidas). */
export function sanitizeAdmisionPostBody(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const id = normalizarIdPaciente(o.paciente_id ?? o.id_paciente ?? o.pacienteId ?? o.idPaciente);
  if (!id) return null;
  const fecha = String(o.fecha_admision ?? o.fecha ?? '').trim();
  return buildAdmisionPostPayload(id, fecha);
}

/** Nest no expone POST /admision en este despliegue (404 / Cannot POST). */
export function esAdmisionNoDisponibleEnBackend(status: number, message?: string): boolean {
  if (status === 404) return true;
  const low = (message ?? '').toLowerCase();
  return low.includes('cannot post') && low.includes('admision');
}

/**
 * Registra admisión. Si el backend no tiene módulo admisión, el alta ya quedó en POST /api/paciente.
 */
export async function postAdmisionAlBackend(
  idPaciente: string,
  fechaAdmision: string
): Promise<{ ok: boolean; status: number; json: unknown; registradoViaPaciente?: boolean }> {
  const payload = buildAdmisionPostPayload(idPaciente, fechaAdmision);
  const res = await fetchJsonBackend(
    '/api/admision',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Tiempo de espera agotado al registrar admisión'
  );

  if (res.ok || res.status === 409) {
    return { ok: true, status: res.status, json: res.json };
  }

  const serverMsg = extraerMensajeErrorJson(res.json);
  if (esAdmisionNoDisponibleEnBackend(res.status, serverMsg)) {
    return {
      ok: true,
      status: 201,
      json: {
        paciente_id: idPaciente,
        fecha_admision: payload.fecha_admision,
        fecha: payload.fecha_admision,
        registrado_via: 'paciente',
      },
      registradoViaPaciente: true,
    };
  }

  if (res.status >= 500) {
    return { ok: false, status: res.status, json: res.json };
  }

  return { ok: false, status: res.status, json: res.json };
}

/**
 * Crea o localiza al paciente en la tabla `paciente` antes de admisión/triaje.
 * Devuelve meta con fila que incluye `id` / `paciente_id` para el POST de admisión.
 */
export async function asegurarPacienteRegistradoEnBackend(
  datos: DatosPacienteFormulario,
  meta: { fila: Record<string, unknown> | null; desdePacienteApi: boolean }
): Promise<{ fila: Record<string, unknown> | null; desdePacienteApi: boolean }> {
  const idExistente = idPacienteParaPostAdmision(meta.fila, meta.desdePacienteApi);
  if (idExistente != null) {
    await actualizarPacienteEnBackend(idExistente, datos);
    return meta;
  }

  const codigo = datos.tipoDocumentoCodigo.trim().toUpperCase() || 'DNI';
  const numero = datos.numeroDocumento.trim();
  if (!numero) {
    throw new Error('El número de documento es obligatorio para registrar al paciente.');
  }

  if (datos.tipoDocumentoId > 0) {
    const consulta = await consultarPacienteDesdeApi(codigo, numero, datos.tipoDocumentoId);
    if (consulta?.ok && consulta.adm.exists && consulta.adm.data) {
      return { fila: consulta.adm.data, desdePacienteApi: true };
    }
  }

  const payload = buildPacientePostPayload(datos);
  const res = await fetchJsonBackend(
    '/api/paciente',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Tiempo de espera agotado al registrar paciente'
  );

  if (!res.ok && res.status !== 409) {
    const msg =
      extraerMensajeErrorJson(res.json) ?? `No se pudo registrar el paciente (código ${res.status}).`;
    throw new Error(msg);
  }

  const idResp = extraerIdPacienteDeRespuesta(res.json);
  if (idResp != null) {
    const filaResp = extraerFilaAdmisionDeRespuesta(res.json);
    return {
      fila: filaResp ? { ...filaPacienteMinima(idResp, datos), ...filaResp, id: idResp, paciente_id: idResp } : filaPacienteMinima(idResp, datos),
      desdePacienteApi: true,
    };
  }

  if (datos.tipoDocumentoId > 0) {
    const despues = await consultarPacienteDesdeApi(codigo, numero, datos.tipoDocumentoId);
    if (despues?.ok && despues.adm.exists && despues.adm.data) {
      const idBd = idPacienteParaPostAdmision(despues.adm.data, true);
      if (idBd) await actualizarPacienteEnBackend(idBd, datos);
      return { fila: despues.adm.data, desdePacienteApi: true };
    }
  }

  const enListado = await buscarPacienteEnListadoApi(codigo, numero);
  if (enListado) {
    const idList = idPacienteParaPostAdmision(enListado, true);
    if (idList) await actualizarPacienteEnBackend(idList, datos);
    return { fila: enListado, desdePacienteApi: true };
  }

  const filaResp = extraerFilaAdmisionDeRespuesta(res.json);
  if (filaResp) {
    const idFila = idPacienteParaPostAdmision(filaResp, true);
    if (idFila != null) {
      await actualizarPacienteEnBackend(idFila, datos);
      return { fila: { ...filaResp, id: idFila, paciente_id: idFila }, desdePacienteApi: true };
    }
  }

  if (res.status === 409 && datos.tipoDocumentoId > 0) {
    const dup = await consultarPacienteDesdeApi(codigo, numero, datos.tipoDocumentoId);
    if (dup?.ok && dup.adm.exists && dup.adm.data) {
      const idDup = idPacienteParaPostAdmision(dup.adm.data, true);
      if (idDup) {
        await actualizarPacienteEnBackend(idDup, datos);
        return { fila: dup.adm.data, desdePacienteApi: true };
      }
    }
    throw new Error(
      'El paciente ya existe pero no se pudo recuperar su ID. Valide el documento en la pestaña Validación e intente de nuevo.'
    );
  }

  throw new Error(
    extraerMensajeErrorJson(res.json) ??
      'El paciente se registró pero el servidor no devolvió el ID. Recargue, valide el DNI e intente de nuevo.'
  );
}

/** Misma validación que Historias: paciente (buscar-documento) o admisión. */
export async function pacienteRegistradoEnBackend(
  numeroDoc: string,
  opciones?: { codigoDoc?: string; tipoDocumentoId?: number }
): Promise<boolean> {
  const codigo = (opciones?.codigoDoc ?? 'DNI').trim().toUpperCase();
  let tipoId = opciones?.tipoDocumentoId ?? 0;
  if (!tipoId || tipoId <= 0) {
    try {
      const res = await fetchApi('/api/tablas-maestras/tipo-documento/activos', {
        method: 'GET',
        cache: 'no-store',
      });
      if (res.ok) {
        const dniTipo = parseTiposDocumentoApi(await res.json()).find((t) => t.codigo === 'DNI');
        tipoId = dniTipo?.id ?? 1;
      } else {
        tipoId = 1;
      }
    } catch {
      tipoId = 1;
    }
  }
  const consulta = await consultarPacientePorDocumento(codigo, numeroDoc.trim(), tipoId);
  return consulta.ok && consulta.existe;
}
