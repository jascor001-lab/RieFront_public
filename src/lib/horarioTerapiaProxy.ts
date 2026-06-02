import 'server-only';

import { getBackendOrigin } from '@/lib/backendOrigin';

function origin(): string {
  return getBackendOrigin();
}

export function horarioTerapiaPostTargets(): string[] {
  const o = origin();
  if (!o) return [];
  const bases = ['horario-terapia', 'api/horario-terapia'];
  return bases.flatMap((b) => [`${o}/${b}`, `${o}/${b}/`]);
}
