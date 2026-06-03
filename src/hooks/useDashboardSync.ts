'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  buildSeguimientosDesdeEvolucion,
  cargarHistoriasDesdeBackend,
  parseCitasApi,
  parseMedicosApi,
} from '@/lib/backendSync';
import {
  guardarCacheCitas,
  guardarCacheHistorias,
  guardarCacheMedicos,
  hidratarStoresDesdeCache,
} from '@/lib/offlineDataCache';
import { fetchApi, mensajeErrorApi } from '@/lib/clientFetch';
import { useBackendReachabilityStore } from '@/store/useBackendReachabilityStore';
import { useCitasStore } from '@/store/useCitasStore';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useMedicosStore } from '@/store/useMedicosStore';

/** Carga datos del backend en el tablero principal (no bloquea la navegación). */
export function useDashboardSync() {
  const setCitas = useCitasStore((s) => s.setCitas);
  const setHistorias = useHistoriasStore((s) => s.setHistorias);
  const setSeguimientos = useHistoriasStore((s) => s.setSeguimientos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);
  const [errorSync, setErrorSync] = useState('');
  const [cargando, setCargando] = useState(false);

  const refrescar = useCallback(async () => {
    const reach = useBackendReachabilityStore.getState();
    const state = {
      historias: useHistoriasStore.getState().historias,
      seguimientos: useHistoriasStore.getState().seguimientos,
      citas: useCitasStore.getState().citas,
      medicos: useMedicosStore.getState().medicos,
    };

    hidratarStoresDesdeCache({
      ...state,
      setHistorias,
      setSeguimientos,
      setCitas,
      setMedicos,
    });

    if (reach.debeOmitirFetch()) {
      setErrorSync(reach.mensaje || 'Sin conexión con el servidor.');
      setCargando(false);
      return;
    }

    setCargando(true);
    setErrorSync('');
    const errores: string[] = [];

    const tareas = await Promise.allSettled([
      (async () => {
        const { historias: historiasMerged, errorSync: errHc } =
          await cargarHistoriasDesdeBackend(useHistoriasStore.getState().historias);
        setHistorias(historiasMerged);
        if (errHc) errores.push(errHc);
        else guardarCacheHistorias(historiasMerged, useHistoriasStore.getState().seguimientos);

        try {
          const evoRes = await fetchApi('/api/evolucion-clinica', { method: 'GET' });
          if (evoRes.ok) {
            const evoBody = await evoRes.json().catch(() => []);
            const seg = buildSeguimientosDesdeEvolucion(evoBody, historiasMerged);
            setSeguimientos(seg);
            guardarCacheHistorias(historiasMerged, seg);
          }
        } catch {
          /* opcional */
        }
      })(),
      (async () => {
        const citasRes = await fetchApi('/api/cita', { method: 'GET' });
        if (citasRes.ok) {
          const citasBody = await citasRes.json().catch(() => []);
          const parsed = parseCitasApi(citasBody);
          setCitas(parsed);
          guardarCacheCitas(parsed);
        } else {
          errores.push(await mensajeErrorApi(citasRes, 'No se pudieron cargar las citas.'));
        }
      })(),
      (async () => {
        const medRes = await fetchApi('/api/medico', { method: 'GET' });
        if (medRes.ok) {
          const medBody = await medRes.json().catch(() => []);
          const parsed = parseMedicosApi(medBody, useMedicosStore.getState().medicos);
          setMedicos(parsed);
          guardarCacheMedicos(parsed);
        } else {
          errores.push(await mensajeErrorApi(medRes, 'No se pudieron cargar los médicos.'));
        }
      })(),
    ]);

    for (const t of tareas) {
      if (t.status === 'rejected') {
        errores.push('Error al sincronizar datos.');
      }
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
