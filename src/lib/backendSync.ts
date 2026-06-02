import { fechaHoyPeruStr, type Cita } from '@/data/citasMock';
import {
  doctorDesdeObservaciones,
  estadoCitaDesdeBackend,
  motivoDesdeObservaciones,
  parseFhInicioADisplay,
} from '@/lib/citaBd';
import { prioridadDesdeBackend } from '@/lib/citaPrioridad';
import {
  parsearListaEvolucionApi,
  type EvolucionApiItem,
} from '@/lib/evolucionBd';
import type {
  HistoriaClinica,
  SeguimientoClinico,
} from '@/store/useHistoriasStore';
import { CATALOGO_ESPECIALIDAD_DEFAULT } from '@/lib/catalogoEspecialidadDefault';
import {
  especialidadesIdsDesdeRegistro,
  especialidadesNumericasParaNest,
  esTextoSoloIdsEspecialidad,
  nombresEspecialidadPorIds,
  nombresEspecialidadesDesdeRegistro,
} from '@/lib/especialidadApi';
import { leerEspecialidadMedicoCache } from '@/lib/medicoEspecialidadCache';
import type { Medico, MedicoEstado } from '@/store/useMedicosStore';
import { fetchApi, mensajeErrorApi } from '@/lib/clientFetch';

type AdmisionApiItem = Record<string, unknown>;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** Mismo criterio aproximado que Nest (`IsEmail`): requiere dominio con punto. */
export function correoValidoParaMedico(correo: string): boolean {
  const c = correo.trim();
  if (!c) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);
}

export function formatBackendErrorMessage(
  body: unknown,
  fallback = 'No se pudo completar la operación.'
): string {
  if (!body || typeof body !== 'object') return fallback;
  const o = body as Record<string, unknown>;
  const msg = o.message;
  if (Array.isArray(msg)) {
    const parts = msg.map((x) => str(x)).filter(Boolean);
    if (parts.length) return parts.join(' ');
  }
  if (typeof msg === 'string' && msg.trim()) {
    const m = msg.trim();
    if (/numeric string is expected/i.test(m)) {
      return 'Un campo numérico tiene letras o símbolos. Revise DNI, teléfono y CMP (solo números).';
    }
    return m;
  }
  return fallback;
}

const MEDICO_POST_KEYS = [
  'numero_documento',
  'tipo_documento_id',
  'nombre',
  'paterno',
  'materno',
  'correo',
  'telefono',
  'numero_colegiado',
  'activo',
  'especialidades',
] as const;

/** Solo campos permitidos por CreateMedicoDto (evita 400 por propiedades extra). */
export function sanitizeMedicoNestPostBody(
  record: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (let i = 0; i < MEDICO_POST_KEYS.length; i++) {
    const key = MEDICO_POST_KEYS[i];
    if (key in record) out[key] = record[key];
  }
  return out;
}

/** Nest `@IsNumberString()` en DNI, teléfono, CMP y tipo_documento_id. */
export function normalizeMedicoNestPostBody(
  record: Record<string, unknown>
): Record<string, unknown> {
  const out = sanitizeMedicoNestPostBody(record);

  const tipoId = Number(out.tipo_documento_id ?? 1);
  out.tipo_documento_id =
    Number.isFinite(tipoId) && tipoId > 0 ? String(Math.trunc(tipoId)) : '1';

  const doc = str(out.numero_documento).replace(/\D/g, '');
  if (doc) out.numero_documento = doc;

  const tel = str(out.telefono).replace(/\D/g, '');
  out.telefono = tel || null;

  const cmp = str(out.numero_colegiado);
  out.numero_colegiado = cmp || null;

  return out;
}

function validarSoloDigitos(valor: string, etiqueta: string): string {
  const t = valor.trim();
  if (!t) return '';
  if (!/^\d+$/.test(t)) {
    throw new Error(`${etiqueta} debe contener solo números (sin letras ni símbolos).`);
  }
  return t;
}

function normalizarDni(v: unknown): string {
  return str(v).replace(/\D/g, '');
}

function normalizarNombreCompleto(raw: string): string {
  const parts = str(raw).split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    const last = out[out.length - 1];
    if (last && last.toLowerCase() === part.toLowerCase()) continue;
    out.push(part);
  }
  return out.join(' ');
}

function isoToDdMmYyyy(raw: string): string {
  const s = str(raw);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s.includes('/') ? s : fechaHoyPeruStr();
  const year = Number(m[1]);
  const hoy = new Date();
  if (year < 2020 || year > hoy.getFullYear() + 1) return fechaHoyPeruStr();
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function firstNonEmpty(...values: unknown[]): string {
  for (const v of values) {
    const t = str(v);
    if (t) return t;
  }
  return '';
}

/** Nombre legible cuando Nest devuelve `paciente` como objeto anidado. */
export function nombrePacienteDesdeValor(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string') return normalizarNombreCompleto(v);
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  if (typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    const nest = [o.nombre, o.paterno, o.materno, o.name, o.lastname, o.apellido_paterno, o.apellido_materno]
      .filter(Boolean)
      .join(' ');
    return normalizarNombreCompleto(
      firstNonEmpty(nest, o.nombre_completo, o.paciente_nombre, o.full_name)
    );
  }
  return '';
}

export function dniPacienteDesdeValor(v: unknown, item?: Record<string, unknown>): string {
  const desdeObj =
    v && typeof v === 'object' && !Array.isArray(v)
      ? str((v as Record<string, unknown>).numero_documento ?? (v as Record<string, unknown>).dni)
      : '';
  if (desdeObj) return desdeObj;
  if (typeof v === 'string') return v.trim();
  if (item) {
    return str(firstNonEmpty(item.dni_paciente, item.dni, item.numero_documento, item.numeroDocumento));
  }
  return '';
}

function fechaMs(raw: unknown): number {
  const s = str(raw);
  if (!s) return 0;
  const t = new Date(s.replace(' ', 'T')).getTime();
  return Number.isFinite(t) ? t : 0;
}

function crearCodigoHistoria(index: number): string {
  const year = new Date().getFullYear();
  return `HC-${year}-${String(index + 1).padStart(4, '0')}`;
}

function normalizarEstadoMedico(raw: unknown): MedicoEstado {
  if (raw === false || raw === 0) return 'Inactivo';
  if (raw === true || raw === 1) return 'Activo';
  const s = str(raw).toLowerCase();
  if (s === 'inactivo' || s === 'inactive' || s === '0' || s === 'false') return 'Inactivo';
  return 'Activo';
}

function idNumericoDesdeBackend(raw: unknown, idx: number, existente: Medico | null): number {
  if (existente && existente.backendId && String(raw) === existente.backendId) return existente.id;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    let h = 0;
    for (let i = 0; i < raw.length; i++) h = ((h << 5) - h + raw.charCodeAt(i)) | 0;
    return Math.abs(h) || idx + 1;
  }
  return existente?.id ?? idx + 1;
}

function apellidosDesdeApi(item: Record<string, unknown>, fallback = ''): string {
  const paterno = str(item.paterno ?? item.apellido_paterno);
  const materno = str(item.materno ?? item.apellido_materno);
  if (paterno && materno) return `${paterno} ${materno}`.trim();
  return firstNonEmpty(paterno, materno, item.apellidos, item.apellido, item.lastname, fallback);
}

function especialidadDesdeItemMedico(
  item: Record<string, unknown>,
  existente: Medico | null
): string {
  const nombres = nombresEspecialidadesDesdeRegistro(item.especialidades);
  if (nombres.length > 0) return nombres.join(', ');

  const arr = item.especialidades;
  if (Array.isArray(arr) && arr.length > 0) {
    const first = arr[0];
    if (first && typeof first === 'object' && !Array.isArray(first)) {
      const nombre = str((first as Record<string, unknown>).nombre);
      if (nombre) return nombre;
    }
  }

  const espRaw = item.especialidad;
  if (espRaw && typeof espRaw === 'object' && !Array.isArray(espRaw)) {
    const nombre = str((espRaw as Record<string, unknown>).nombre);
    if (nombre) return nombre;
  }

  const desdeApi = firstNonEmpty(
    item.especialidad_nombre,
    typeof espRaw === 'string' ? espRaw : '',
    item.specialty
  );
  if (desdeApi) {
    if (esTextoSoloIdsEspecialidad(desdeApi)) {
      const ids = especialidadesIdsDesdeRegistro(item.especialidades);
      const nombres = nombresEspecialidadPorIds(
        ids.length > 0 ? ids : desdeApi.split(/[,;|/]+/).map((s) => s.trim()),
        CATALOGO_ESPECIALIDAD_DEFAULT
      );
      if (nombres.length > 0) return nombres.join(', ');
    }
    return desdeApi;
  }

  const cache = leerEspecialidadMedicoCache(
    str(item.numero_documento ?? item.dni),
    typeof item.id === 'string' ? item.id : null
  );
  if (cache) return cache;

  const prev = existente?.especialidad?.trim();
  if (prev && prev !== '—') return prev;
  return '';
}

export function splitApellidosMedico(apellidos: string): { paterno: string; materno: string } {
  const parts = apellidos.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { paterno: '', materno: '' };
  if (parts.length === 1) return { paterno: parts[0], materno: '' };
  return { paterno: parts[0], materno: parts.slice(1).join(' ') };
}

function esErrorApiMedico(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const o = raw as Record<string, unknown>;
  return (
    typeof o.message === 'string' &&
    (typeof o.statusCode === 'number' || typeof o.error === 'string') &&
    !('dni' in o) &&
    !('nombres' in o) &&
    !('nombre' in o)
  );
}

export function filasMedicosDesdePayload(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) {
    return raw.filter(
      (x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
    );
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.value)) return filasMedicosDesdePayload(o.value);
    if (Array.isArray(o.data)) return filasMedicosDesdePayload(o.data);
    if (Array.isArray(o.items)) return filasMedicosDesdePayload(o.items);
    if (!esErrorApiMedico(raw)) return [o];
  }
  return [];
}

export function parseMedicosApi(raw: unknown, actuales: Medico[] = []): Medico[] {
  if (esErrorApiMedico(raw)) return actuales;

  const payloadArray = filasMedicosDesdePayload(raw);

  const actualByDni = new Map<string, Medico>();
  actuales.forEach((m) => {
    const dni = normalizarDni(m.dni);
    if (dni) actualByDni.set(dni, m);
  });

  const parsed: Medico[] = payloadArray
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
    .map((item, idx) => {
      const existente =
        actualByDni.get(normalizarDni(item.dni ?? item.numero_documento)) ?? null;
      const backendId =
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : existente?.backendId;
      const id = idNumericoDesdeBackend(item.id ?? item.id_medico, idx, existente);

      const nombres = firstNonEmpty(item.nombre, item.nombres, item.name, existente?.nombres);
      const apellidos = apellidosDesdeApi(item, existente?.apellidos ?? '');
      const espIdsArr = especialidadesIdsDesdeRegistro(item.especialidades);
      let espIdRaw = str(item.especialidad_id ?? item.especialidadId);
      if (!espIdRaw && espIdsArr.length > 0) espIdRaw = espIdsArr[0];
      const especialidadesIds =
        espIdsArr.length > 0 ? espIdsArr : existente?.especialidadesIds;
      const especialidadId = espIdRaw || existente?.especialidadId;

      const tipoEspId = str(
        item.tipo_especialista_id ??
          item.tipoEspecialistaId ??
          item.id_tipo_especialista ??
          item.tipo_especialista
      );

      const medico: Medico = {
        id,
        backendId,
        nombres: nombres || '—',
        apellidos: apellidos || '—',
        dni: firstNonEmpty(item.numero_documento, item.dni, existente?.dni, '—'),
        cmp: firstNonEmpty(
          item.numero_colegiado,
          item.cmp,
          item.codigo_cmp,
          item.codigo,
          existente?.cmp,
          '—'
        ),
        especialidad:
          especialidadDesdeItemMedico(item, existente) ||
          (existente?.especialidad && existente.especialidad !== '—' ? existente.especialidad : '') ||
          '—',
        telefono: firstNonEmpty(item.telefono, item.phone, existente?.telefono, '-'),
        email: firstNonEmpty(item.correo, item.email, existente?.email, '-'),
        estado: normalizarEstadoMedico(
          item.activo ?? item.estado ?? item.estado_laboral ?? existente?.estado
        ),
      };
      if (especialidadId) medico.especialidadId = especialidadId;
      if (especialidadesIds?.length) medico.especialidadesIds = especialidadesIds;
      if (tipoEspId) medico.tipoEspecialistaId = tipoEspId;
      return medico;
    })
    .filter((m) => m.nombres !== '—' || m.dni !== '—');

  if (parsed.length === 0) return actuales;

  const dnisVistos = new Set<string>();
  const merged: Medico[] = [];
  for (const m of parsed) {
    const dni = normalizarDni(m.dni);
    if (dni && dnisVistos.has(dni)) continue;
    if (dni) dnisVistos.add(dni);
    merged.push(m);
  }

  actuales.forEach((m) => {
    const dni = normalizarDni(m.dni);
    if (!dni || dnisVistos.has(dni)) return;
    merged.push(m);
  });

  return merged.sort((a, b) => b.id - a.id);
}

export type MedicoFormPayload = {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  dni: string;
  cmp: string;
  /** IDs del catálogo `/especialidad` (al menos uno). */
  especialidadesIds: string[];
  telefono: string;
  email: string;
};

/** Cuerpo PATCH para cambiar estado laboral (`activo` en backend). */
export function buildMedicoPatchEstadoPayload(estado: MedicoEstado): Record<string, unknown> {
  return { activo: estado === 'Activo' };
}

/** Cuerpo PATCH con estado y/o especialidades del catálogo Nest. */
export function buildMedicoPatchPayload(opts: {
  estado?: MedicoEstado;
  especialidadesIds?: string[];
}): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (opts.estado != null) {
    body.activo = opts.estado === 'Activo';
  }
  if (opts.especialidadesIds != null) {
    const especialidades = especialidadesNumericasParaNest(opts.especialidadesIds);
    if (especialidades.length > 0) {
      body.especialidades = especialidades;
    }
  }
  return body;
}

/** Cuerpo POST para `POST http://host:3006/api/medico`. */
export function buildMedicoPostPayload(form: MedicoFormPayload): Record<string, unknown> {
  const telefono = form.telefono.trim();
  const correo = form.email.trim();
  const espIds = form.especialidadesIds
    .map((id) => String(id ?? '').trim())
    .filter(Boolean);

  if (correo && !correoValidoParaMedico(correo)) {
    throw new Error(
      'Correo electrónico inválido. Use un formato como nombre@dominio.com o déjelo vacío.'
    );
  }

  const dni = validarSoloDigitos(form.dni, 'DNI');
  if (!dni) throw new Error('El DNI es obligatorio.');
  const cmp = validarSoloDigitos(form.cmp, 'CMP / código colegiatura');
  if (!cmp) throw new Error('El CMP / código colegiatura es obligatorio.');
  const telefonoDigits = telefono ? validarSoloDigitos(telefono, 'Teléfono') : '';

  if (espIds.length === 0) {
    throw new Error('Seleccione al menos una especialidad del catálogo.');
  }

  const especialidades = especialidadesNumericasParaNest(espIds);
  if (especialidades.length === 0) {
    throw new Error(
      'Los IDs de especialidad no son válidos. Recargue el catálogo y seleccione del servidor.'
    );
  }

  return normalizeMedicoNestPostBody({
    numero_documento: dni,
    tipo_documento_id: '1',
    nombre: form.nombres.trim(),
    paterno: form.apellidoPaterno.trim(),
    materno: form.apellidoMaterno.trim(),
    correo: correo || null,
    telefono: telefonoDigits || null,
    numero_colegiado: cmp,
    activo: true,
    especialidades,
  });
}

/** Filas de citas desde array Nest, `{ data }`, `{ citas }` o un solo objeto cita. */
export function extractFilasCitasApi(raw: unknown): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter(
      (x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
    );
  }
  if (typeof raw !== 'object') return [];
  const o = raw as Record<string, unknown>;
  for (const key of ['data', 'value', 'citas', 'items', 'results', 'content', 'records']) {
    if (Array.isArray(o[key])) return extractFilasCitasApi(o[key]);
  }
  if ('id' in o || 'paciente_id' in o || 'fh_inicio' in o || 'estado_cita' in o) {
    return [o];
  }
  return [];
}

export function parseCitasApi(raw: unknown): Cita[] {
  const payloadArray = extractFilasCitasApi(raw);

  return payloadArray
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
    .map((item, idx) => {
      const rawId = item.id;
      const idRaw = Number(rawId);
      const id = Number.isFinite(idRaw) && idRaw > 0 ? idRaw : idx + 1;
      const backendId = rawId != null ? String(rawId).trim() : '';

      const pacienteObj =
        item.paciente && typeof item.paciente === 'object' && !Array.isArray(item.paciente)
          ? (item.paciente as Record<string, unknown>)
          : null;
      const espObj =
        item.especialidad && typeof item.especialidad === 'object' && !Array.isArray(item.especialidad)
          ? (item.especialidad as Record<string, unknown>)
          : null;

      const fhInicio = firstNonEmpty(item.fh_inicio, item.fecha_cita, item.fecha);
      const { fecha: fechaIso, hora: horaFh } = parseFhInicioADisplay(fhInicio);
      const horaRaw = horaFh || firstNonEmpty(item.hora_cita, item.hora);
      const hora = horaRaw.slice(0, 5);

      const obs = firstNonEmpty(item.observaciones, item.notas);
      const motivoCancel =
        firstNonEmpty(item.motivo_cancelacion, item.motivoCancelacion) ||
        motivoDesdeObservaciones(obs);

      const nombrePaciente = firstNonEmpty(
        nombrePacienteDesdeValor(item.paciente),
        item.nombre_paciente,
        nombrePacienteDesdeValor(pacienteObj)
      );
      const dniPac =
        dniPacienteDesdeValor(item.paciente, item) ||
        str(firstNonEmpty(item.dni_paciente, item.dni, item.numero_documento));
      const nombreEsp = firstNonEmpty(
        espObj?.nombre,
        item.especialidad_nombre,
        typeof item.especialidad === 'string' ? item.especialidad : '',
        'General'
      );
      const espIdRaw = str(item.especialidad_id ?? espObj?.id);

      return {
        id,
        backendId: backendId || undefined,
        paciente: nombrePaciente || `Paciente ${id}`,
        dni: dniPac,
        areaClinica: nombreEsp,
        especialidad: nombreEsp,
        especialidadId: espIdRaw || undefined,
        fecha: fechaIso ? isoToDdMmYyyy(fechaIso) : isoToDdMmYyyy(fhInicio),
        hora: hora || '00:00',
        estado: estadoCitaDesdeBackend(firstNonEmpty(item.estado_cita, item.estado, 'PROGRAMADA')),
        prioridad: prioridadDesdeBackend(item.prioridad ?? item.prioridad_cita),
        terapeuta:
          doctorDesdeObservaciones(obs) ||
          firstNonEmpty(item.doctor_especialista, item.terapeuta, 'Sin asignar'),
        notas: obs || '-',
        motivoCancelacion: motivoCancel || undefined,
      };
    });
}

/** Filas de API Nest: array, `{ data }`, `{ value }` o un solo objeto paciente/admisión. */
export function extractFilasApi(raw: unknown): AdmisionApiItem[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((x): x is AdmisionApiItem => !!x && typeof x === 'object' && !Array.isArray(x));
  }
  if (typeof raw !== 'object') return [];
  const o = raw as Record<string, unknown>;
  if (Array.isArray(o.value)) {
    return extractFilasApi(o.value);
  }
  if (Array.isArray(o.data)) {
    return extractFilasApi(o.data);
  }
  if ('id' in o && ('numero_documento' in o || 'dni' in o || 'nombre' in o || 'name' in o)) {
    return [o];
  }
  return [];
}

export function nombrePacienteDesdeFila(row: AdmisionApiItem): string {
  const nest = [row.nombre, row.paterno, row.materno].filter(Boolean).join(' ');
  const legacy = [row.name, row.lastname ?? row.apellido_paterno, row.apellido_materno]
    .filter(Boolean)
    .join(' ');
  return normalizarNombreCompleto(firstNonEmpty(nest, legacy));
}

function edadDesdeFila(row: AdmisionApiItem, fallback = 0): number {
  const edadRaw = Number.parseInt(firstNonEmpty(row.age, row.edad), 10);
  if (Number.isFinite(edadRaw) && edadRaw >= 0) return edadRaw;
  const fn = firstNonEmpty(row.fecha_nacimiento, row.birthdate, row.fechaNacimiento);
  if (!fn) return fallback;
  const nac = new Date(fn.includes('T') ? fn : fn.replace(' ', 'T'));
  if (!Number.isFinite(nac.getTime())) return fallback;
  const hoy = new Date();
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad -= 1;
  return edad >= 0 ? edad : fallback;
}

function tipoDocumentoDesdeFila(row: AdmisionApiItem, fallback = 'DNI'): string {
  const nested =
    row.tipo_documento && typeof row.tipo_documento === 'object' && !Array.isArray(row.tipo_documento)
      ? str((row.tipo_documento as Record<string, unknown>).codigo)
      : '';
  return firstNonEmpty(nested, row.tipo_documento, row.tipoDocumento, fallback).toUpperCase() || fallback;
}

function mergeHistoriasDesdeFilas(rows: AdmisionApiItem[], actuales: HistoriaClinica[]): HistoriaClinica[] {
  const actualByDni = new Map<string, HistoriaClinica>();
  actuales.forEach((h) => {
    const dni = normalizarDni(h.dni);
    if (dni) actualByDni.set(dni, h);
  });

  const dnisUnicos = new Set<string>();
  const output: HistoriaClinica[] = [];

  rows.forEach((row, idx) => {
    const dni = normalizarDni(row.dni ?? row.numero_documento);
    if (!dni || dnisUnicos.has(dni)) return;
    dnisUnicos.add(dni);

    const existente = actualByDni.get(dni);
    const nombre = nombrePacienteDesdeFila(row);
    const fechaIngreso = isoToDdMmYyyy(
      firstNonEmpty(
        row.fecha_admision,
        row.fecha,
        row.created_at,
        row.fecha_creacion,
        row.fecha_registro,
        row.createdAt
      )
    );
    const distrito = firstNonEmpty(
      row.vivienda_direccion,
      row.addres,
      row.address,
      row.distrito,
      existente?.distrito,
      '-'
    );
    const diagnostico = firstNonEmpty(
      row.diagnostico,
      row.diagnosis,
      row.dx,
      existente?.diagnostico,
      'Pendiente'
    );
    const doctor = firstNonEmpty(
      row.doctor_especialista,
      row.doctor,
      row.medico,
      row.terapeuta,
      existente?.terapeuta,
      'Sin asignar'
    );

    output.push({
      id: existente?.id ?? idx + 1,
      codigo: existente?.codigo ?? crearCodigoHistoria(idx),
      paciente: nombre || existente?.paciente || `Paciente ${dni}`,
      edad: edadDesdeFila(row, existente?.edad ?? 0),
      tipoDocumento: existente?.tipoDocumento ?? tipoDocumentoDesdeFila(row),
      dni,
      fechaIngreso: existente?.fechaIngreso || fechaIngreso || fechaHoyPeruStr(),
      terapeuta: doctor,
      distrito,
      diagnostico,
      estado: existente?.estado || 'Activa',
      ultimaActualizacion: fechaIngreso || existente?.ultimaActualizacion || fechaHoyPeruStr(),
      proximaEvaluacion: existente?.proximaEvaluacion || '-',
      motivo: existente?.motivo || 'Paciente registrado en el sistema.',
      antecedentes: existente?.antecedentes || '',
      planTerapeutico: existente?.planTerapeutico || 'Pendiente de tratamiento clínico',
      evolucion: existente?.evolucion || '',
      resumenClinico:
        existente?.resumenClinico ||
        'Historia clínica vinculada al paciente registrado. Admisión y seguimiento disponibles.',
      genero: firstNonEmpty(row.genero, row.gender, existente?.genero),
      telefono: firstNonEmpty(row.telefono, row.phone, existente?.telefono, '-'),
      email: firstNonEmpty(row.correo, row.email, existente?.email, '-'),
      fechaPrimeraConsulta: existente?.fechaPrimeraConsulta || '',
    });
  });

  actuales.forEach((h) => {
    const dni = normalizarDni(h.dni);
    if (!dni || dnisUnicos.has(dni)) return;
    output.push(h);
  });

  const fechaHistoriaMs = (dateStr: string): number => {
    const parts = dateStr.trim().split('/');
    if (parts.length === 3) {
      const [day, month, year] = parts;
      const t = new Date(`${year}-${month}-${day}`).getTime();
      return Number.isFinite(t) ? t : 0;
    }
    return fechaMs(dateStr);
  };

  return output.sort((a, b) => fechaHistoriaMs(b.ultimaActualizacion) - fechaHistoriaMs(a.ultimaActualizacion));
}

/** Pacientes de `GET /api/paciente` → filas de historias clínicas. */
export function buildHistoriasDesdePacientes(
  pacientesRaw: unknown,
  actuales: HistoriaClinica[] = []
): HistoriaClinica[] {
  return mergeHistoriasDesdeFilas(extractFilasApi(pacientesRaw), actuales);
}

export function buildHistoriasDesdeAdmision(
  admisionRaw: unknown,
  actuales: HistoriaClinica[] = []
): HistoriaClinica[] {
  return mergeHistoriasDesdeFilas(extractFilasApi(admisionRaw), actuales);
}

export type CargaHistoriasResult = {
  historias: HistoriaClinica[];
  errorSync: string | null;
};

/** Combina pacientes + admisión y enriquece con evoluciones si el endpoint responde. */
export async function cargarHistoriasDesdeBackend(
  actuales: HistoriaClinica[]
): Promise<CargaHistoriasResult> {
  let merged = [...actuales];
  let pacOk = false;
  let admOk = false;
  let ultimoError = '';

  try {
    const pacRes = await fetchApi('/api/paciente', { method: 'GET' });
    if (pacRes.ok) {
      pacOk = true;
      const pacBody = await pacRes.json().catch(() => []);
      merged = buildHistoriasDesdePacientes(pacBody, merged);
    } else {
      ultimoError = await mensajeErrorApi(
        pacRes,
        'No se pudo cargar pacientes desde el servidor.'
      );
    }
  } catch {
    ultimoError =
      'No hay conexión con el servidor de pacientes. Revise BACKEND_ORIGIN y que Nest esté activo.';
  }

  try {
    const admRes = await fetchApi('/api/admision', { method: 'GET' });
    if (admRes.ok) {
      admOk = true;
      const admBody = await admRes.json().catch(() => []);
      merged = buildHistoriasDesdeAdmision(admBody, merged);
    } else if (!pacOk) {
      ultimoError = await mensajeErrorApi(
        admRes,
        'No se pudo cargar admisión desde el servidor.'
      );
    }
  } catch {
    if (!pacOk) {
      ultimoError =
        'No hay conexión con el servidor de admisión. Revise BACKEND_ORIGIN y que Nest esté activo.';
    }
  }

  try {
    const evoRes = await fetchApi('/api/evolucion-clinica', { method: 'GET' });
    if (evoRes.ok) {
      const evoBody = await evoRes.json().catch(() => []);
      merged = enriquecerHistoriasConEvolucion(merged, evoBody);
    }
  } catch {
    /* evoluciones opcionales */
  }

  const errorSync =
    !pacOk && !admOk
      ? ultimoError || 'No se pudo cargar el listado desde el servidor.'
      : null;

  return { historias: merged, errorSync };
}

export function enriquecerHistoriasConEvolucion(
  historias: HistoriaClinica[],
  evolucionRaw: unknown
): HistoriaClinica[] {
  const evoluciones = parsearListaEvolucionApi(evolucionRaw);
  const ultimaPorDni = new Map<string, EvolucionApiItem>();

  for (const ev of evoluciones) {
    const dni = normalizarDni(ev.dni_paciente);
    if (!dni) continue;
    const prev = ultimaPorDni.get(dni);
    if (!prev) {
      ultimaPorDni.set(dni, ev);
      continue;
    }
    if (fechaMs(ev.fecha_hora) >= fechaMs(prev.fecha_hora)) {
      ultimaPorDni.set(dni, ev);
    }
  }

  return historias.map((h) => {
    const dni = normalizarDni(h.dni);
    if (!dni) return h;
    const ev = ultimaPorDni.get(dni);
    if (!ev) return h;

    const diagnostico = firstNonEmpty(ev.diagnostico, ev.evaluacion, h.diagnostico);
    const tratamiento = firstNonEmpty(ev.tratamiento, ev.plan, h.planTerapeutico);
    const evolucion = firstNonEmpty(ev.observaciones, h.evolucion);
    const medico = firstNonEmpty(ev.medico, ev.medico_id, h.terapeuta);
    const ultimaActualizacion = firstNonEmpty(isoToDdMmYyyy(str(ev.fecha_hora)), h.ultimaActualizacion);

    return {
      ...h,
      diagnostico: diagnostico || h.diagnostico,
      planTerapeutico: tratamiento || h.planTerapeutico,
      evolucion: evolucion || h.evolucion,
      terapeuta: medico || h.terapeuta,
      ultimaActualizacion: ultimaActualizacion || h.ultimaActualizacion,
    };
  });
}

export function buildSeguimientosDesdeEvolucion(
  evolucionRaw: unknown,
  historias: HistoriaClinica[]
): SeguimientoClinico[] {
  const list: EvolucionApiItem[] = parsearListaEvolucionApi(evolucionRaw);
  const historiaByDni = new Map<string, HistoriaClinica>();
  historias.forEach((h) => {
    const dni = normalizarDni(h.dni);
    if (dni) historiaByDni.set(dni, h);
  });

  return list
    .map((ev, idx) => {
      const dni = normalizarDni(ev.dni_paciente);
      const historia = historiaByDni.get(dni);
      if (!historia) return null;
      return {
        id: str(ev.id_evolucion || ev.id || `EV-${String(idx + 1).padStart(4, '0')}`),
        historiaId: historia.id,
        fechaHora: str(ev.fecha_hora).slice(0, 16).replace('T', ' ') || new Date().toISOString().slice(0, 16).replace('T', ' '),
        medico: firstNonEmpty(ev.medico, ev.medico_id, 'Sin asignar'),
        areaProcedencia: firstNonEmpty(ev.area_procedencia, ev.areaProcedencia, '-'),
        tipoAtencion: firstNonEmpty(ev.tipo_atencion, ev.tipoAtencion, '-'),
        subjetivo: firstNonEmpty(ev.sintomas, ev.subjetivo, ''),
        objetivo: firstNonEmpty(ev.hallazgos, ev.objetivo, ''),
        evaluacion: firstNonEmpty(ev.diagnostico, ev.evaluacion, ''),
        plan: firstNonEmpty(ev.tratamiento, ev.plan, ''),
        observaciones: firstNonEmpty(ev.observaciones, ''),
      } as SeguimientoClinico;
    })
    .filter((x): x is SeguimientoClinico => !!x);
}
