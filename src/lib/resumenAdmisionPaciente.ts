import { formatearFechaDdMmYyyy } from '@/lib/fechaPeru';
import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';
import type { HistoriaClinica } from '@/store/useHistoriasStore';

/** Datos de admisión mostrados en solo lectura (expediente módulo 1). */
export type ResumenAdmisionPaciente = {
  nombrePaciente: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  tipoDocumento: string;
  dni: string;
  genero: string;
  fechaNacimiento: string;
  edad: string;
  telefono: string;
  email: string;
  fechaAdmision: string;
  apoderadoNombre: string;
  apoderadoParentesco: string;
  celularEmergencia: string;
};

export function resumenAdmisionVacio(): ResumenAdmisionPaciente {
  return {
    nombrePaciente: '',
    apellidoPaterno: '',
    apellidoMaterno: '',
    tipoDocumento: 'DNI',
    dni: '',
    genero: '',
    fechaNacimiento: '',
    edad: '',
    telefono: '',
    email: '',
    fechaAdmision: '',
    apoderadoNombre: '',
    apoderadoParentesco: '',
    celularEmergencia: '',
  };
}

export function nombreCompletoDesdeResumen(r: ResumenAdmisionPaciente): string {
  return [r.nombrePaciente, r.apellidoPaterno, r.apellidoMaterno]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' ');
}

export function resumenTienePaciente(r: ResumenAdmisionPaciente): boolean {
  return !!(r.dni.trim() || r.nombrePaciente.trim() || r.apellidoPaterno.trim());
}

function celda(valor: string, fallback = '—'): string {
  const v = String(valor ?? '').trim();
  return v || fallback;
}

export function etiquetaFechaResumen(iso: string): string {
  const v = String(iso ?? '').trim();
  if (!v) return '—';
  const f = formatearFechaDdMmYyyy(v);
  return f || v;
}

export type CeldaResumen = { etiqueta: string; valor: string };

export function celdasPacienteResumen(r: ResumenAdmisionPaciente): CeldaResumen[] {
  return [
    { etiqueta: 'Nombres', valor: celda(r.nombrePaciente) },
    { etiqueta: 'Apellido paterno', valor: celda(r.apellidoPaterno) },
    { etiqueta: 'Apellido materno', valor: celda(r.apellidoMaterno) },
    {
      etiqueta: 'Documento',
      valor:
        r.dni.trim() ? `${celda(r.tipoDocumento, 'DNI')} ${r.dni.trim()}` : '—',
    },
    { etiqueta: 'Género', valor: celda(r.genero) },
    { etiqueta: 'Fecha de nacimiento', valor: etiquetaFechaResumen(r.fechaNacimiento) },
    { etiqueta: 'Edad', valor: celda(r.edad) },
    { etiqueta: 'Teléfono', valor: celda(r.telefono) },
    { etiqueta: 'E-mail', valor: celda(r.email) },
    { etiqueta: 'Fecha de admisión', valor: etiquetaFechaResumen(r.fechaAdmision) },
  ];
}

/** Fallback cuando solo hay historia clínica + expediente (sin formulario de admisión). */
export function resumenDesdeHistoriaYExpediente(
  historia: HistoriaClinica,
  expediente: ExpedienteTerapeutico
): ResumenAdmisionPaciente {
  const partes = String(historia.paciente ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const nombrePaciente = partes[0] ?? '';
  const apellidoPaterno = partes[1] ?? '';
  const apellidoMaterno = partes.slice(2).join(' ');
  const dg = expediente.datosGenerales;
  return {
    nombrePaciente,
    apellidoPaterno,
    apellidoMaterno,
    tipoDocumento: String(historia.tipoDocumento ?? 'DNI'),
    dni: String(historia.dni ?? ''),
    genero: String(historia.genero ?? ''),
    fechaNacimiento: '',
    edad: historia.edad != null ? String(historia.edad) : '',
    telefono: String(historia.telefono ?? ''),
    email: String(historia.email ?? ''),
    fechaAdmision: String(historia.fechaIngreso ?? ''),
    apoderadoNombre: dg.apoderadoNombre,
    apoderadoParentesco: dg.apoderadoParentesco,
    celularEmergencia: dg.celularEmergencia,
  };
}

export function celdasApoderadoResumen(r: ResumenAdmisionPaciente): CeldaResumen[] {
  return [
    { etiqueta: 'Nombre del apoderado', valor: celda(r.apoderadoNombre) },
    { etiqueta: 'Parentesco', valor: celda(r.apoderadoParentesco) },
    { etiqueta: 'Celular de emergencia', valor: celda(r.celularEmergencia) },
  ];
}
