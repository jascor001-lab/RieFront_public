'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  buildSeguimientosDesdeEvolucion,
  cargarHistoriasDesdeBackend,
  parseCitasApi,
  parseMedicosApi,
} from '@/lib/backendSync';
import { fetchApi, mensajeErrorApi } from '@/lib/clientFetch';
import { useCitasStore } from '@/store/useCitasStore';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useMedicosStore } from '@/store/useMedicosStore';

/** Carga datos del backend en el tablero principal. */
export function useDashboardSync() {
  const setCitas = useCitasStore((s) => s.setCitas);
  const setHistorias = useHistoriasStore((s) => s.setHistorias);
  const setSeguimientos = useHistoriasStore((s) => s.setSeguimientos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);
  const [errorSync, setErrorSync] = useState('');
  const [cargando, setCargando] = useState(false);

  const refrescar = useCallback(async () => {
    setCargando(true);
    setErrorSync('');
    const errores: string[] = [];

    try {
      const { historias: historiasMerged, errorSync: errHc } =
        await cargarHistoriasDesdeBackend(useHistoriasStore.getState().historias);
      setHistorias(historiasMerged);
      if (errHc) errores.push(errHc);

      try {
        const evoRes = await fetchApi('/api/evolucion-clinica', { method: 'GET' });
        if (evoRes.ok) {
          const evoBody = await evoRes.json().catch(() => []);
          setSeguimientos(buildSeguimientosDesdeEvolucion(evoBody, historiasMerged));
        }
      } catch {
        /* seguimientos opcionales */
      }
    } catch {
      errores.push('No se pudieron cargar historias clínicas.');
    }

    try {
      const citasRes = await fetchApi('/api/cita', { method: 'GET' });
      if (citasRes.ok) {
        const citasBody = await citasRes.json().catch(() => []);
        setCitas(parseCitasApi(citasBody));
      } else {
        errores.push(
          await mensajeErrorApi(citasRes, 'No se pudieron cargar las citas.')
        );
      }
    } catch {
      errores.push('No se pudieron cargar las citas (sin conexión).');
    }

    try {
      const medRes = await fetchApi('/api/medico', { method: 'GET' });
      if (medRes.ok) {
        const medBody = await medRes.json().catch(() => []);
        setMedicos(parseMedicosApi(medBody, useMedicosStore.getState().medicos));
      } else {
        errores.push(
          await mensajeErrorApi(medRes, 'No se pudieron cargar los médicos.')
        );
      }
    } catch {
      errores.push('No se pudieron cargar los médicos (sin conexión).');
    }

    if (errores.length > 0) {
      setErrorSync(errores[0]);
    }
    setCargando(false);
  }, [setCitas, setHistorias, setSeguimientos, setMedicos]);

  useEffect(() => {
    void refrescar();
  }, [refrescar]);

  return { errorSync, cargando, refrescar };
}
