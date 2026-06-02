/**
 * Ejes / tipos de terapia del plan de intervención (MoliRie).
 * Valor guardado: código (TL, TO, AB, PP, PI, ET).
 */

export const OPCIONES_EJE_TERAPIA = [
  {
    value: 'TL',
    label: 'Terapeuta de Lenguaje / Fonoaudiólogo',
    codigo: 'TL',
  },
  {
    value: 'TO',
    label: 'Terapeuta Ocupacional',
    codigo: 'TO',
  },
  {
    value: 'AB',
    label: 'Terapeuta Conductual / Especialista ABA',
    codigo: 'AB',
  },
  {
    value: 'PP',
    label: 'Psicopedagogo',
    codigo: 'PP',
  },
  {
    value: 'PI',
    label: 'Psicólogo Clínico Infantil y de la Adolescencia',
    codigo: 'PI',
  },
  {
    value: 'ET',
    label: 'Especialista en Estimulación Temprana / Educador Inicial',
    codigo: 'ET',
  },
] as const;

export type CodigoEjeTerapia = (typeof OPCIONES_EJE_TERAPIA)[number]['value'];

const POR_CODIGO = new Map(
  OPCIONES_EJE_TERAPIA.map((o) => [o.value.toUpperCase(), o] as const)
);

/** Etiqueta para listados, PDF y resúmenes. */
export function etiquetaEjeTerapia(raw: string | undefined): string {
  const v = String(raw ?? '').trim();
  if (!v) return '';
  const hit = POR_CODIGO.get(v.toUpperCase());
  if (hit) return hit.label;
  return v;
}

/** Normaliza valor legacy o código a código oficial, o '' si no coincide. */
export function normalizarCodigoEjeTerapia(raw: string | undefined): string {
  const v = String(raw ?? '').trim();
  if (!v) return '';
  if (POR_CODIGO.has(v.toUpperCase())) return v.toUpperCase();
  const porLabel = OPCIONES_EJE_TERAPIA.find(
    (o) => o.label.toLowerCase() === v.toLowerCase()
  );
  return porLabel?.value ?? v;
}
