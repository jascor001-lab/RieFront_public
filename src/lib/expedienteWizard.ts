import type { ExpedienteTerapeutico, ModuloExpedienteKey } from '@/lib/expedienteTerapeutico';
import { MODULOS_EXPEDIENTE } from '@/lib/expedienteTerapeutico';
import {
  leerProgramasTerapia,
  programaDisponibleEnPlanIntervencion,
} from '@/lib/programaTerapia';
import { isRichTextEmpty } from '@/lib/richText';

/** Asistente del expediente clínico (4 módulos). */
export const PASOS_WIZARD = MODULOS_EXPEDIENTE;

export type ResultadoGuardarModulo = {
  ok: boolean;
  error?: string;
  aviso?: string;
};

export function validarModuloWizard(
  modulo: ModuloExpedienteKey,
  exp: ExpedienteTerapeutico,
  opts?: { cieCodigo?: string }
): string | null {
  const t = (s: string | undefined) => String(s ?? '').trim();

  switch (modulo) {
    case 'datosGenerales':
      return null;
    case 'evaluacionIntegral':
      if (!t(exp.motivoConsulta.descripcion)) {
        return 'Indique por qué acude el niño o adolescente (evaluación integral).';
      }
      return null;
    case 'diagnostico':
      if (!t(opts?.cieCodigo) && isRichTextEmpty(exp.diagnostico.principal)) {
        return 'Seleccione un diagnóstico CIE-11 o describa el diagnóstico principal.';
      }
      return null;
    case 'planIntervencion': {
      if (!t(exp.planIntervencion.programaTerapiaId)) {
        return 'Seleccione un programa registrado en Terapias y Especialidades.';
      }
      const prog = leerProgramasTerapia().find((p) => p.id === exp.planIntervencion.programaTerapiaId);
      if (prog && !programaDisponibleEnPlanIntervencion(prog)) {
        return 'El programa elegido debe tener especialidad, terapia y horario completos y estar activo.';
      }
      return null;
    }
    default:
      return null;
  }
}

export function validarDocumentacionExpediente(exp: ExpedienteTerapeutico): string | null {
  if (!exp.consentimientos.informado) {
    return 'Marque el consentimiento informado (12. Consentimientos).';
  }
  if (!exp.consentimientos.usoDatos) {
    return 'Marque la autorización de uso de datos personales.';
  }
  if (!exp.consentimientos.autorizacionIntervencion) {
    return 'Marque la autorización de intervención.';
  }
  return null;
}

export function consentimientosCompletos(exp: ExpedienteTerapeutico): boolean {
  const c = exp.consentimientos;
  return c.informado && c.usoDatos && c.autorizacionIntervencion;
}

/** Arma el payload mínimo de consulta desde el expediente (sin signos vitales). */
export function consultaMinimaDesdeExpediente(
  exp: ExpedienteTerapeutico,
  cieCodigo: string,
  cieNombre: string,
  dni: string
) {
  return {
    dni: dni.trim(),
    motivoConsulta: exp.motivoConsulta.descripcion.trim(),
    diagnosticoCie10: cieCodigo.trim(),
    diagnosticoCie10Nombre: cieNombre.trim(),
    estadoConsulta: 'EN_ESPERA' as const,
    condicionPaciente: 'Estable en el programa',
  };
}
