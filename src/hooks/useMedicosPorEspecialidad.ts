'use client';

import { useEffect, useMemo } from 'react';
import { parseMedicosApi } from '@/lib/backendSync';
import { medicoAtiendeEspecialidad, normalizarTextoEsp } from '@/lib/especialidadApi';
import { useEspecialidadesCatalogo } from '@/hooks/useEspecialidadesCatalogo';
import { useMedicosStore } from '@/store/useMedicosStore';

/** Médicos activos cuya especialidad coincide con el nombre del catálogo. */
export function useMedicosPorEspecialidad(especialidadNombre: string) {
  const medicos = useMedicosStore((s) => s.medicos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);
  const { items: especialidades, cargando: cargandoEspecialidades } = useEspecialidadesCatalogo();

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

  const especialidadSeleccionada = useMemo(() => {
    const nombre = especialidadNombre.trim();
    if (!nombre) return null;
    const norm = normalizarTextoEsp(nombre);
    return (
      especialidades.find((e) => normalizarTextoEsp(e.nombre) === norm) ??
      especialidades.find((e) => normalizarTextoEsp(e.codigo) === norm) ??
      null
    );
  }, [especialidades, especialidadNombre]);

  const medicosDisponibles = useMemo(() => {
    const activos = medicos.filter((m) => m.estado === 'Activo');
    if (!especialidadSeleccionada) return activos;
    return activos.filter((m) =>
      medicoAtiendeEspecialidad(m.especialidad, especialidadSeleccionada, m.especialidadesIds)
    );
  }, [medicos, especialidadSeleccionada]);

  return {
    medicosDisponibles,
    especialidadSeleccionada,
    cargandoEspecialidades,
    tieneEspecialidad: !!especialidadNombre.trim(),
  };
}
