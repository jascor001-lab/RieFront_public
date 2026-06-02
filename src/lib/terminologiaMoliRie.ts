/**
 * Terminología oficial del centro MoliRie (neurodesarrollo infantil y adolescente).
 * Usar estas constantes en UI; las rutas y contratos API (`/medico`, `/consulta`) se mantienen.
 */

export const MARCA = {
  nombre: 'MoliRie',
  subtitulo: 'Centro de Regulación, Intervención y Evaluación',
  foco: 'Desarrollo infantil y adolescente',
  moliterapias: 'Crecemos · Aprendemos · Avanzamos juntos',
} as const;

export const META = {
  title: 'MoliRie - Gestión terapéutica',
  description:
    'Gestión de sesiones, niños y adolescentes, expedientes terapéuticos y reportes para centros de neurodesarrollo.',
} as const;

export const NAV = {
  dashboard: 'Dashboard',
  citas: 'Citas',
  pacientes: 'Niños y adolescentes',
  profesionales: 'Terapeutas',
  expedientes: 'Expedientes terapéuticos',
  evolucionesTerapeuticas: 'Evoluciones terapéuticas',
  informesConsentimientos: 'Informes y consentimientos',
  reportes: 'Reportes',
  terapiasEspecialidades: 'Terapias y Especialidades',
} as const;

/** Sinónimos UI (el backend conserva nombres técnicos). */
/** Cinco módulos del registro de historias clínicas (presentación oficial MoliRie). */
export const MODULOS_HC = {
  datosGenerales: 'Datos generales',
  evaluacionIntegral: 'Evaluación integral',
  diagnostico: 'Diagnóstico',
  planIntervencion: 'Plan de intervención',
  seguimientoEvolutivo: 'Seguimiento evolutivo',
} as const;

export const EXPEDIENTE_DESCRIPCION =
  'El sistema de historias clínicas del centro está estructurado en módulos que permiten un registro ordenado, seguro y trazable de la atención terapéutica.';

export const TERMINOS = {
  expediente: 'Expediente terapéutico',
  expedientes: 'Expedientes terapéuticos',
  sesion: 'Sesión',
  sesiones: 'Sesiones',
  evaluacion: 'Evaluación',
  consulta: 'Evaluación inicial',
  terapeuta: 'Terapeuta',
  profesional: 'Profesional',
  diagnostico: 'Perfil funcional / diagnóstico',
  admision: 'Registro',
  ingreso: 'Ingreso al programa',
  alta: 'Egreso del programa',
  motivoSesion: 'Motivo de la sesión',
  motivoDemanda: 'Demanda terapéutica',
  planTerapeutico: 'Plan terapéutico',
  seguimiento: 'Seguimiento terapéutico',
  evolucion: 'Evolución terapéutica',
  paciente: 'Niño/adolescente',
  pacientes: 'Niños y adolescentes',
} as const;

/** Áreas MoliTerapias (menú del centro). */
export const AREAS_MOLITERAPIAS = [
  'Lenguaje y comunicación',
  'Terapia ocupacional',
  'Conducta / ABA / regulación',
  'Aprendizaje / dificultades escolares',
  'Terapia emocional / psicología',
  'Estimulación temprana',
] as const;
