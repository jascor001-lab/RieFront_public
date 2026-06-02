import 'server-only';

import { getBackendOrigin } from '@/lib/backendOrigin';

function targetsFor(segment: string): string[] {
  const origin = getBackendOrigin();
  if (!origin) return [];
  const path = segment.replace(/^\/+|\/+$/g, '');
  const bases = [path, `api/${path}`];
  return bases.flatMap((b) => [`${origin}/${b}`, `${origin}/${b}/`]);
}

export function antecedentesTargets(): string[] {
  return targetsFor('antecedentes');
}

export function desaEvolutivoTargets(): string[] {
  return targetsFor('desaevolutivo');
}

export function areaFamiliarTargets(): string[] {
  return targetsFor('areafamiliar');
}

export function evalClinicaTargets(): string[] {
  return targetsFor('evalclinica');
}
