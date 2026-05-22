import type { CatalogoMedicamentoItem } from '@/lib/catalogoMedicamentoApi';

/** Catálogo de referencia cuando Nest devuelve stub vacío. */
export const CATALOGO_MEDICAMENTO_DEFAULT: CatalogoMedicamentoItem[] = [
  { id: 'paracetamol', nombre: 'Paracetamol', descripcion: 'Analgésico / antipirético', activo: true },
  { id: 'ibuprofeno', nombre: 'Ibuprofeno', descripcion: 'AINE', activo: true },
  { id: 'metformina', nombre: 'Metformina', descripcion: 'Antidiabético oral', activo: true },
  { id: 'losartan', nombre: 'Losartán', descripcion: 'Antihipertensivo', activo: true },
  { id: 'omeprazol', nombre: 'Omeprazol', descripcion: 'Protector gástrico', activo: true },
  { id: 'amoxicilina', nombre: 'Amoxicilina', descripcion: 'Antibiótico', activo: true },
];

export function fusionarCatalogoMedicamentoConDefault(
  items: CatalogoMedicamentoItem[]
): CatalogoMedicamentoItem[] {
  if (items.length > 0) return items;
  return [...CATALOGO_MEDICAMENTO_DEFAULT];
}
