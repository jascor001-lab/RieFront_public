'use client';

import { useEffect, useMemo } from 'react';
import { parseMedicosApi } from '@/lib/backendSync';
import { normalizarTextoEsp } from '@/lib/especialidadApi';
import { normalizarCodigoEjeTerapia } from '@/lib/catalogoEjeTerapia';
import { useMedicosStore } from '@/store/useMedicosStore';

function tipoEspecialistaDeMedico(item: {
  especialidad?: string;
  tipoEspecialistaId?: string;
}): string {
  return String(item.tipoEspecialistaId ?? '').trim();
}

/** Médicos activos filtrados por tipo de especialista (y opcionalmente especialidad clínica). */
export function useMedicosPorTipoEspecialista(
  tipoEspecialistaId: string,
  tipoEspecialistaNombre: string,
  especialidadId?: string
) {
  const medicos = useMedicosStore((s) => s.medicos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/medico', { method: 'GET', cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const body = await res.json().catch(() => []);
        if (!cancelled) {
          setMedicos(parseMedicosApi(body, useMedicosStore.getState().medicos));
        }
      } catch {
        /* store local */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setMedicos]);

  const medicosDisponibles = useMemo(() => {
    const activos = medicos.filter((m) => m.estado === 'Activo');
    const tipoId = tipoEspecialistaId.trim();
    const tipoNom = normalizarTextoEsp(tipoEspecialistaNombre);
    const espId = String(especialidadId ?? '').trim();

    if (!tipoId && !tipoNom) {
      return espId
        ? activos.filter((m) => {
            const ids = m.especialidadesIds ?? (m.especialidadId ? [m.especialidadId] : []);
            return ids.some((x) => String(x).trim() === espId);
          })
        : activos;
    }

    return activos.filter((m) => {
      const medTipoId = tipoEspecialistaDeMedico(m);
      if (tipoId && medTipoId && medTipoId === tipoId) return true;

      const codigoEje = normalizarCodigoEjeTerapia(medTipoId || m.especialidad);
      if (tipoId && codigoEje && codigoEje === normalizarCodigoEjeTerapia(tipoId)) return true;

      if (tipoNom) {
        const espNorm = normalizarTextoEsp(m.especialidad);
        if (espNorm.includes(tipoNom) || tipoNom.includes(espNorm)) return true;
      }

      if (espId) {
        const ids = m.especialidadesIds ?? (m.especialidadId ? [m.especialidadId] : []);
        if (ids.some((x) => String(x).trim() === espId)) return true;
      }

      return false;
    });
  }, [medicos, tipoEspecialistaId, tipoEspecialistaNombre, especialidadId]);

  return {
    medicosDisponibles,
    tieneFiltro: !!(tipoEspecialistaId.trim() || tipoEspecialistaNombre.trim()),
  };
}
