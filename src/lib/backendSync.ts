import { fechaHoyPeruStr, type Cita } from '@/data/citasMock';
import {
  parsearListaEvolucionApi,
  type EvolucionApiItem,
} from '@/lib/evolucionBd';
import type {
  HistoriaClinica,
  SeguimientoClinico,
} from '@/store/useHistoriasStore';
import type { Medico, MedicoEstado } from '@/store/useMedicosStore';

type AdmisionApiItem = Record<string, unknown>;

function str(v: unknown): string {
  return String(v ?? '').trim();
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
  if (!m) return s || fechaHoyPeruStr();
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function firstNonEmpty(...values: unknown[]): string {
  for (const v of values) {
    const t = str(v);
    if (t) return t;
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

export function parseMedicosApi(raw: unknown, actuales: Medico[] = []): Medico[] {
  if (esErrorApiMedico(raw)) return actuales;

  const payloadArray =
    Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).data)
        ? ((raw as Record<string, unknown>).data as unknown[])
        : raw && typeof raw === 'object' && !esErrorApiMedico(raw)
          ? [raw]
          : [];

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
      const edadRaw = Number.parseInt(
        firstNonEmpty(item.edad, item.age, existente?.edad),
        10
      );

      return {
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
        especialidad: firstNonEmpty(item.especialidad, item.specialty, existente?.especialidad, '—'),
        fechaNacimiento: firstNonEmpty(
          item.fecha_nacimiento,
          item.birthdate,
          item.fechaNacimiento,
          existente?.fechaNacimiento,
          '-'
        ),
        edad: Number.isFinite(edadRaw) ? edadRaw : (existente?.edad ?? 0),
        telefono: firstNonEmpty(item.telefono, item.phone, existente?.telefono, '-'),
        email: firstNonEmpty(item.correo, item.email, existente?.email, '-'),
        estado: normalizarEstadoMedico(
          item.activo ?? item.estado ?? item.estado_laboral ?? existente?.estado
        ),
      } satisfies Medico;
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
  especialidad: string;
  fechaNacimiento: string;
  edad: number;
  telefono: string;
  email: string;
};

/** Cuerpo POST para `POST http://host:3006/api/medico`. */
export function buildMedicoPostPayload(form: MedicoFormPayload): Record<string, unknown> {
  const telefono = form.telefono.trim();
  const correo = form.email.trim();

  return {
    numero_documento: form.dni.trim(),
    tipo_documento_id: 1,
    nombre: form.nombres.trim(),
    paterno: form.apellidoPaterno.trim(),
    materno: form.apellidoMaterno.trim(),
    correo: correo || null,
    telefono: telefono || null,
    numero_colegiado: form.cmp.trim(),
    especialidad: form.especialidad.trim(),
    activo: true,
  };
}

export function parseCitasApi(raw: unknown): Cita[] {
  const payloadArray =
    Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).data)
        ? ((raw as Record<string, unknown>).data as unknown[])
        : [];

  const estadoToUi = (estadoRaw: string): Cita['estado'] => {
    const s = estadoRaw.toLowerCase();
    if (s === 'confirmada' || s === 'confirmado') return 'Confirmada';
    if (s === 'completada' || s === 'completado') return 'Completada';
    if (s === 'cancelada' || s === 'cancelado') return 'Cancelada';
    return 'Pendiente';
  };

  return payloadArray
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
    .map((item, idx) => {
      const idRaw = Number(item.id);
      const id = Number.isFinite(idRaw) && idRaw > 0 ? idRaw : idx + 1;
      const horaRaw = firstNonEmpty(item.hora_cita, item.hora);
      const hora = horaRaw.slice(0, 5);
      return {
        id,
        paciente: firstNonEmpty(item.paciente, item.nombre_paciente, `Paciente ${id}`),
        dni: firstNonEmpty(item.dni_paciente, item.dni, item.numero_documento),
        areaClinica: firstNonEmpty(item.area_clinica, item.areaClinica, 'General'),
        fecha: isoToDdMmYyyy(firstNonEmpty(item.fecha_cita, item.fecha)),
        hora: hora || '00:00',
        estado: estadoToUi(firstNonEmpty(item.estado, 'pendiente')),
        terapeuta: firstNonEmpty(item.doctor_especialista, item.terapeuta, 'Sin asignar'),
        notas: firstNonEmpty(item.notas, '-'),
      };
    });
}

export function buildHistoriasDesdeAdmision(
  admisionRaw: unknown,
  actuales: HistoriaClinica[]
): HistoriaClinica[] {
  const rows = Array.isArray(admisionRaw)
    ? admisionRaw.filter((x): x is AdmisionApiItem => !!x && typeof x === 'object')
    : [];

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
    const nombre = normalizarNombreCompleto(
      [row.name, row.lastname ?? row.apellido_paterno, row.apellido_materno].filter(Boolean).join(' ')
    );
    const edadRaw = Number.parseInt(firstNonEmpty(row.age), 10);
    const fechaIngreso = isoToDdMmYyyy(firstNonEmpty(row.created_at, row.fecha_registro, row.createdAt));
    const distrito = firstNonEmpty(row.addres, row.address, row.distrito, existente?.distrito, '-');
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
      edad: Number.isFinite(edadRaw) ? edadRaw : (existente?.edad ?? 0),
      tipoDocumento: existente?.tipoDocumento ?? 'DNI',
      dni,
      fechaIngreso: existente?.fechaIngreso || fechaIngreso || fechaHoyPeruStr(),
      terapeuta: doctor,
      distrito,
      diagnostico,
      estado: existente?.estado || 'Activa',
      ultimaActualizacion: fechaIngreso || existente?.ultimaActualizacion || fechaHoyPeruStr(),
      proximaEvaluacion: existente?.proximaEvaluacion || '-',
      motivo: existente?.motivo || '',
      antecedentes: existente?.antecedentes || '',
      planTerapeutico: existente?.planTerapeutico || '',
      evolucion: existente?.evolucion || '',
      resumenClinico: existente?.resumenClinico || '',
      genero: existente?.genero,
      telefono: firstNonEmpty(row.phone, existente?.telefono, '-'),
      email: firstNonEmpty(row.email, existente?.email, '-'),
      fechaPrimeraConsulta: existente?.fechaPrimeraConsulta || '',
    });
  });

  actuales.forEach((h) => {
    const dni = normalizarDni(h.dni);
    if (!dni || dnisUnicos.has(dni)) return;
    output.push(h);
  });

  return output;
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
