export type EstadoProgramaTerapia = 'activo' | 'inactivo';

export const OPCIONES_ESTADO_PROGRAMA_TERAPIA: {
  value: EstadoProgramaTerapia;
  label: string;
}[] = [
  { value: 'activo', label: 'Activo' },
  { value: 'inactivo', label: 'Inactivo' },
];

export function normalizarEstadoProgramaTerapia(
  raw?: string | null
): EstadoProgramaTerapia {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'inactivo' || v === 'inactive') return 'inactivo';
  return 'activo';
}

export function etiquetaEstadoProgramaTerapia(
  estado: EstadoProgramaTerapia | string | undefined
): string {
  return normalizarEstadoProgramaTerapia(estado) === 'inactivo' ? 'Inactivo' : 'Activo';
}

export function programaTerapiaEstaActivo(
  estado: EstadoProgramaTerapia | string | undefined
): boolean {
  return normalizarEstadoProgramaTerapia(estado) === 'activo';
}
