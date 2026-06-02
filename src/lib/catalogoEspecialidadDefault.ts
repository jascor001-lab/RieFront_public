import type { EspecialidadItem } from '@/lib/especialidadApi';

/**
 * Catálogo MoliTerapias cuando el backend no responde o devuelve lista vacía.
 * Alineado a las áreas del centro (lenguaje, TO, conducta, aprendizaje, emocional, estimulación temprana).
 */
export const CATALOGO_ESPECIALIDAD_DEFAULT: EspecialidadItem[] = [
  { id: '1', nombre: 'Fonoaudiología', codigo: 'FON', activo: true },
  { id: '2', nombre: 'Terapia de lenguaje', codigo: 'LEN', activo: true },
  { id: '3', nombre: 'Terapia ocupacional', codigo: 'TO', activo: true },
  { id: '4', nombre: 'Psicología infantil', codigo: 'PSI', activo: true },
  { id: '5', nombre: 'Psicopedagogía', codigo: 'PPE', activo: true },
  { id: '6', nombre: 'Terapia ABA / Conducta', codigo: 'ABA', activo: true },
  { id: '7', nombre: 'Neuropsicología', codigo: 'NEU', activo: true },
  { id: '8', nombre: 'Estimulación temprana', codigo: 'ET', activo: true },
  { id: '9', nombre: 'Regulación emocional', codigo: 'REG', activo: true },
  { id: '10', nombre: 'Neurodesarrollo', codigo: 'ND', activo: true },
];

export function fusionarEspecialidadesConDefault(items: EspecialidadItem[]): EspecialidadItem[] {
  if (items.length > 0) return items;
  return [...CATALOGO_ESPECIALIDAD_DEFAULT];
}
