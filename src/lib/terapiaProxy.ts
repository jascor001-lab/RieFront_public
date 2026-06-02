import 'server-only';

import { getBackendOrigin } from '@/lib/backendOrigin';

function origin(): string {
  return getBackendOrigin();
}

export function terapiaListTargets(): string[] {
  const o = origin();
  if (!o) return [];
  const bases = [
    'tablas-maestras/terapia',
    'api/tablas-maestras/terapia',
  ];
  return bases.flatMap((b) => [`${o}/${b}`, `${o}/${b}/`]);
}

export function terapiaPostTargets(): string[] {
  return terapiaListTargets();
}

export function terapiaPorEspecialidadTargets(especialidadId: string): string[] {
  const id = String(especialidadId ?? '').trim();
  if (!id) return [];
  const o = origin();
  if (!o) return [];
  const enc = encodeURIComponent(id);
  const bases = [
    `tablas-maestras/terapia/especialidad/${enc}`,
    `api/tablas-maestras/terapia/especialidad/${enc}`,
  ];
  return bases.flatMap((b) => [`${o}/${b}`, `${o}/${b}/`]);
}

export function tipoEspecialistaListTargets(): string[] {
  const o = origin();
  if (!o) return [];
  const bases = [
    'tablas-maestras/tipo-especialista',
    'api/tablas-maestras/tipo-especialista',
    'tablas-maestras/tipo-especialista/activos',
    'api/tablas-maestras/tipo-especialista/activos',
    'tipo-especialista',
    'api/tipo-especialista',
  ];
  return bases.flatMap((b) => [`${o}/${b}`, `${o}/${b}/`]);
}
