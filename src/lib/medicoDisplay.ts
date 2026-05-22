import type { Medico } from '@/store/useMedicosStore';

export function nombreMedicoCompleto(m: Medico): string {
  return `${m.nombres} ${m.apellidos}`.trim();
}
