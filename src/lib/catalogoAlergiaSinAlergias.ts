/** Ítem del catálogo Nest para pacientes sin alergias (`codigo: NONE`). */

import type { AlergiaPacienteItem } from '@/lib/alergiaPacienteBd';
import type { CatalogoAlergiaItem } from '@/lib/catalogoAlergiaApi';

export const CATALOGO_SIN_ALERGIAS_ID = '55bca5ec-9ece-4c03-b718-e4bbb8b72780';
export const CATALOGO_SIN_ALERGIAS_CODIGO = 'NONE';

/** Valores por defecto si el GET del catálogo aún no incluye el ítem. */
export const CATALOGO_SIN_ALERGIAS_DEFECTO: CatalogoAlergiaItem = {
  id: CATALOGO_SIN_ALERGIAS_ID,
  codigo: CATALOGO_SIN_ALERGIAS_CODIGO,
  tipo: 'leve',
  nombre: 'No presento alergias',
  descripcion: 'El paciente reporta que no tiene alergias conocidas',
  activo: true,
};

export function esCatalogoSinAlergias(
  item: Partial<CatalogoAlergiaItem> & Partial<AlergiaPacienteItem>
): boolean {
  const id = String(item.catalogoId ?? item.id ?? '').trim().toLowerCase();
  const codigo = String(item.codigo ?? '').trim().toUpperCase();
  const nombre = String(item.nombre ?? '').trim();
  if (id === CATALOGO_SIN_ALERGIAS_ID.toLowerCase()) return true;
  if (codigo === CATALOGO_SIN_ALERGIAS_CODIGO) return true;
  if (/^no\s+presento\s+alergias$/i.test(nombre)) return true;
  return false;
}

export function buscarSinAlergiasEnCatalogo(catalogo: CatalogoAlergiaItem[]): CatalogoAlergiaItem {
  return catalogo.find(esCatalogoSinAlergias) ?? CATALOGO_SIN_ALERGIAS_DEFECTO;
}

export function itemPacienteSinAlergias(cat?: CatalogoAlergiaItem | null): AlergiaPacienteItem {
  const c = cat ?? CATALOGO_SIN_ALERGIAS_DEFECTO;
  return {
    catalogoId: c.id,
    nombre: c.nombre,
    severidad: 'Leve',
    estadoClinico: 'Activa',
    observaciones: c.descripcion || CATALOGO_SIN_ALERGIAS_DEFECTO.descripcion,
  };
}
