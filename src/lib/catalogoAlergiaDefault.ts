import type { CatalogoAlergiaItem } from '@/lib/catalogoAlergiaApi';

/** Catálogo de referencia cuando Nest devuelve stub vacío (UI alineada a capturas). */
export const CATALOGO_ALERGIA_DEFAULT: CatalogoAlergiaItem[] = [
  { id: 'pollo', tipo: 'Alimentaria', nombre: 'Pollo', descripcion: '', activo: true },
  { id: 'res', tipo: 'Alimentaria', nombre: 'Res', descripcion: '', activo: true },
  { id: 'cerdo', tipo: 'Alimentaria', nombre: 'Cerdo', descripcion: '', activo: true },
  { id: 'pescado', tipo: 'Alimentaria', nombre: 'Pescado', descripcion: '', activo: true },
  { id: 'lacteos', tipo: 'Alimentaria', nombre: 'Lácteos', descripcion: '', activo: true },
];

export function fusionarCatalogoConDefault(items: CatalogoAlergiaItem[]): CatalogoAlergiaItem[] {
  if (items.length > 0) return items;
  return [...CATALOGO_ALERGIA_DEFAULT];
}
