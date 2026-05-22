import type { EspecialidadItem } from '@/lib/especialidadApi';

/** Catálogo de referencia cuando el backend no responde o devuelve lista vacía. */
/** IDs alineados a la tabla `especialidad` del seed Nest (1–10). */
export const CATALOGO_ESPECIALIDAD_DEFAULT: EspecialidadItem[] = [
  { id: '1', nombre: 'Cardiología', codigo: 'CAR', activo: true },
  { id: '2', nombre: 'Dermatología', codigo: 'DER', activo: true },
  { id: '3', nombre: 'Endocrinología', codigo: 'END', activo: true },
  { id: '4', nombre: 'Gastroenterología', codigo: 'GAS', activo: true },
  { id: '5', nombre: 'Geriatría', codigo: 'GER', activo: true },
  { id: '6', nombre: 'Hematología', codigo: 'HEM', activo: true },
  { id: '7', nombre: 'Neurología', codigo: 'NEU', activo: true },
  { id: '8', nombre: 'Oftalmología', codigo: 'OFT', activo: true },
  { id: '9', nombre: 'Oncología', codigo: 'ONC', activo: true },
  { id: '10', nombre: 'Pediatría', codigo: 'PED', activo: true },
];

export function fusionarEspecialidadesConDefault(items: EspecialidadItem[]): EspecialidadItem[] {
  if (items.length > 0) return items;
  return [...CATALOGO_ESPECIALIDAD_DEFAULT];
}
