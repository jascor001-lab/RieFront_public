/**
 * Payloads Nest para secciones del módulo «Evaluación integral».
 * POST /antecedentes, /desaevolutivo, /areafamiliar, /evalclinica
 */

import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';

const TIPOS_PARTO = ['EUTOCICO', 'CESAREA', 'FORCEPS', 'OTRO'] as const;

function t(s: string | undefined): string {
  return String(s ?? '').trim();
}

function tieneTexto(...vals: string[]): boolean {
  return vals.some((v) => v.length > 0);
}

function inferirTipoParto(perinatales: string): string {
  const p = perinatales.toLowerCase();
  if (/ces[aá]rea|cesarea/.test(p)) return 'CESAREA';
  if (/f[oó]rceps|forceps/.test(p)) return 'FORCEPS';
  if (/eut[oó]cico|eutocico|normal/.test(p)) return 'EUTOCICO';
  const hit = TIPOS_PARTO.find((x) => p.includes(x.toLowerCase()));
  return hit ?? 'EUTOCICO';
}

function extraerPesoNacer(perinatales: string): number {
  const m = perinatales.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|g|gramos)?/i);
  if (!m) return 0;
  const n = Number.parseFloat(m[1].replace(',', '.'));
  if (!Number.isFinite(n)) return 0;
  if (/g|gramos/i.test(perinatales) && n > 10) return Math.round(n);
  if (n < 10) return Math.round(n * 1000);
  return Math.round(n * 1000);
}

export function buildAntecedentesPayload(
  exp: ExpedienteTerapeutico,
  consultaId: string
): Record<string, unknown> {
  const a = exp.antecedentes;
  const prenatales = t(a.prenatales);
  const perinatales = t(a.perinatales);
  const postnatales = t(a.postnatales);

  return {
    consulta_id: consultaId,
    emb_planificado: /planificad/i.test(prenatales),
    controler_medicos: prenatales || 'Sin registrar',
    complic_pre: prenatales || 'Sin registrar',
    tipo_parto: inferirTipoParto(perinatales),
    prematuridad: /prematur/i.test(perinatales),
    peso_nacer: extraerPesoNacer(perinatales),
    enferm_post: postnatales || 'Sin registrar',
    hospit_post: postnatales || 'Sin registrar',
  };
}

export function buildDesaEvolutivoPayload(
  exp: ExpedienteTerapeutico,
  consultaId: string
): Record<string, unknown> {
  const d = exp.desarrolloEvolutivo;
  return {
    consulta_id: consultaId,
    contr_cefalico: t(d.controlCefalico) || 'Sin registrar',
    sedestacion: t(d.sedestacion) || 'Sin registrar',
    gateo: t(d.gateo) || 'Sin registrar',
    marcha: t(d.marcha) || 'Sin registrar',
    lengua_inicial: t(d.lenguajeInicial) || 'Sin registrar',
    esfinteres: t(d.controlEsfinteres) || 'Sin registrar',
    notas: t(d.notas) || 'Sin registrar',
  };
}

export function buildAreaFamiliarPayload(
  exp: ExpedienteTerapeutico,
  consultaId: string
): Record<string, unknown> {
  const f = exp.areaFamiliarSocial;
  return {
    consulta_id: consultaId,
    composicion: t(f.composicionFamiliar) || 'Sin registrar',
    dinamica: t(f.dinamicaFamiliar) || 'Sin registrar',
    relacion_parental: t(f.relacionPadres) || 'Sin registrar',
    escolaridad: t(f.escolaridad) || 'Sin registrar',
    conducta: t(f.conducta) || 'Sin registrar',
  };
}

export function buildEvalClinicaPayload(
  exp: ExpedienteTerapeutico,
  consultaId: string
): Record<string, unknown> {
  const e = exp.evaluacionClinica;
  return {
    consulta_id: consultaId,
    lenguaje: t(e.lenguaje) || 'Sin registrar',
    cognitivo: t(e.cognitivo) || 'Sin registrar',
    conductual: t(e.conductual) || 'Sin registrar',
    emocional: t(e.emocional) || 'Sin registrar',
    sensorial: t(e.sensorial) || 'Sin registrar',
    motor: t(e.motor) || 'Sin registrar',
    obs_clinica: t(e.observacion) || 'Sin registrar',
    pruebas: t(e.pruebasAplicadas) || 'Sin registrar',
  };
}

export type SeccionEvaluacionKey =
  | 'antecedentes'
  | 'desarrolloEvolutivo'
  | 'areaFamiliarSocial'
  | 'evaluacionClinica';

const ETIQUETA_SECCION: Record<SeccionEvaluacionKey, string> = {
  antecedentes: 'Antecedentes',
  desarrolloEvolutivo: 'Desarrollo evolutivo',
  areaFamiliarSocial: 'Área familiar',
  evaluacionClinica: 'Evaluación clínica',
};

export function seccionEvaluacionTieneDatos(
  exp: ExpedienteTerapeutico,
  key: SeccionEvaluacionKey
): boolean {
  switch (key) {
    case 'antecedentes':
      return tieneTexto(
        exp.antecedentes.prenatales,
        exp.antecedentes.perinatales,
        exp.antecedentes.postnatales
      );
    case 'desarrolloEvolutivo':
      return tieneTexto(
        exp.desarrolloEvolutivo.controlCefalico,
        exp.desarrolloEvolutivo.sedestacion,
        exp.desarrolloEvolutivo.gateo,
        exp.desarrolloEvolutivo.marcha,
        exp.desarrolloEvolutivo.lenguajeInicial,
        exp.desarrolloEvolutivo.controlEsfinteres,
        exp.desarrolloEvolutivo.notas
      );
    case 'areaFamiliarSocial':
      return tieneTexto(
        exp.areaFamiliarSocial.composicionFamiliar,
        exp.areaFamiliarSocial.dinamicaFamiliar,
        exp.areaFamiliarSocial.relacionPadres,
        exp.areaFamiliarSocial.escolaridad,
        exp.areaFamiliarSocial.conducta
      );
    case 'evaluacionClinica':
      return tieneTexto(
        exp.evaluacionClinica.lenguaje,
        exp.evaluacionClinica.cognitivo,
        exp.evaluacionClinica.conductual,
        exp.evaluacionClinica.emocional,
        exp.evaluacionClinica.sensorial,
        exp.evaluacionClinica.motor,
        exp.evaluacionClinica.observacion,
        exp.evaluacionClinica.pruebasAplicadas
      );
    default:
      return false;
  }
}

export function etiquetaSeccionEvaluacion(key: SeccionEvaluacionKey): string {
  return ETIQUETA_SECCION[key];
}

export function payloadSeccionEvaluacion(
  exp: ExpedienteTerapeutico,
  consultaId: string,
  key: SeccionEvaluacionKey
): Record<string, unknown> {
  switch (key) {
    case 'antecedentes':
      return buildAntecedentesPayload(exp, consultaId);
    case 'desarrolloEvolutivo':
      return buildDesaEvolutivoPayload(exp, consultaId);
    case 'areaFamiliarSocial':
      return buildAreaFamiliarPayload(exp, consultaId);
    case 'evaluacionClinica':
      return buildEvalClinicaPayload(exp, consultaId);
    default:
      return { consulta_id: consultaId };
  }
}

export const SECCIONES_EVALUACION_API: SeccionEvaluacionKey[] = [
  'antecedentes',
  'desarrolloEvolutivo',
  'areaFamiliarSocial',
  'evaluacionClinica',
];

export const RUTA_API_SECCION: Record<SeccionEvaluacionKey, string> = {
  antecedentes: '/api/antecedentes',
  desarrolloEvolutivo: '/api/desaevolutivo',
  areaFamiliarSocial: '/api/areafamiliar',
  evaluacionClinica: '/api/evalclinica',
};
