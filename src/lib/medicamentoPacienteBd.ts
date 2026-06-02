/** Medicamentos habituales del paciente (persistidos en `/medicamento/paciente`). */

import type { CatalogoMedicamentoItem } from '@/lib/catalogoMedicamentoApi';

export type MedicamentoPacienteItem = {
  /** UUID del registro en `/medicamento/paciente` (para DELETE). */
  registroId?: string;
  /** ID del catálogo Nest (`medicamento_id`). */
  catalogoId: string;
  nombre: string;
  consultaId?: string;
  dosis?: string;
  frecuencia?: string;
  via?: string;
  fechaInicio?: string;
  fechaFin?: string;
  observaciones?: string;
};

export function medicamentoPacienteVacio(): MedicamentoPacienteItem {
  return { catalogoId: '', nombre: '', dosis: '', frecuencia: '', observaciones: '' };
}

export function validarMedicamentosPaciente(
  medicamentos: MedicamentoPacienteItem[],
  catalogo: CatalogoMedicamentoItem[]
): string | null {
  const idsUsados = new Set<string>();
  const catalogoIds = new Set(catalogo.map((c) => c.id));

  for (let i = 0; i < medicamentos.length; i++) {
    const m = medicamentos[i];
    const n = i + 1;
    const id = String(m.catalogoId ?? '').trim();
    const nombre = String(m.nombre ?? '').trim();

    if (!id || !nombre) {
      return `Medicamento #${n}: seleccione un ítem del catálogo antes de agregar.`;
    }
    if (catalogo.length > 0 && !catalogoIds.has(id)) {
      return `Medicamento #${n}: "${nombre}" no está en el catálogo activo.`;
    }
    if (idsUsados.has(id)) {
      return `El medicamento "${nombre}" ya está registrado en la lista.`;
    }
    idsUsados.add(id);
  }
  return null;
}

export function lineaMedicamentoParaConsulta(item: MedicamentoPacienteItem): string {
  const partes = [item.nombre.trim()];
  if (item.dosis?.trim()) partes.push(`dosis: ${item.dosis.trim()}`);
  if (item.frecuencia?.trim()) partes.push(`frecuencia: ${item.frecuencia.trim()}`);
  if (item.observaciones?.trim()) partes.push(`obs: ${item.observaciones.trim()}`);
  return partes.join(' — ');
}

export function serializarMedicamentosParaConsulta(items: MedicamentoPacienteItem[]): string[] {
  return items
    .filter((m) => m.catalogoId?.trim() && m.nombre?.trim())
    .map(lineaMedicamentoParaConsulta);
}

export function serializarMedicamentosParaTexto(items: MedicamentoPacienteItem[]): string {
  return serializarMedicamentosParaConsulta(items).join('\n');
}
