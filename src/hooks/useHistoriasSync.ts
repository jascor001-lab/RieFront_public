'use client';

import { useCallback, useEffect, useState } from 'react';
import { cargarHistoriasDesdeBackend } from '@/lib/backendSync';
import { guardarCacheHistorias, hidratarStoresDesdeCache } from '@/lib/offlineDataCache';
import { useBackendReachabilityStore } from '@/store/useBackendReachabilityStore';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useCitasStore } from '@/store/useCitasStore';
import { useMedicosStore } from '@/store/useMedicosStore';

/** Sincroniza historias clínicas con pacientes del backend (no bloquea navegación). */
export function useHistoriasSync() {
  const setHistorias = useHistoriasStore((s) => s.setHistorias);
  const setSeguimientos = useHistoriasStore((s) => s.setSeguimientos);
  const setCitas = useCitasStore((s) => s.setCitas);
  const setMedicos = useMedicosStore((s) => s.setMedicos);
  const [cargando, setCargando] = useState(false);
  const [errorSync, setErrorSync] = useState('');

  const refrescar = useCallback(async () => {
    const reach = useBackendReachabilityStore.getState();
    hidratarStoresDesdeCache({
      historias: useHistoriasStore.getState().historias,
      seguimientos: useHistoriasStore.getState().seguimientos,
      citas: useCitasStore.getState().citas,
      medicos: useMedicosStore.getState().medicos,
      setHistorias,
      setSeguimientos,
      setCitas,
      setMedicos,
    });

    if (reach.debeOmitirFetch()) {
      const actuales = useHistoriasStore.getState().historias;
      setErrorSync(
        actuales.length > 0
          ? reach.mensaje || 'Sin conexión. Mostrando datos guardados en este equipo.'
          : 'Sin conexión con el servidor. Registre pacientes cuando el backend esté activo.'
      );
      setCargando(false);
      return;
    }

    setCargando(true);
    setErrorSync('');
    try {
      const actuales = useHistoriasStore.getState().historias;
      const { historias: merged, errorSync: errApi } =
        await cargarHistoriasDesdeBackend(actuales);
      setHistorias(merged);
      guardarCacheHistorias(merged, useHistoriasStore.getState().seguimientos);
      if (errApi) {
        setErrorSync(errApi);
      } else if (merged.length === 0) {
        setErrorSync(
          'No hay pacientes registrados aún. Regístrelos en Pacientes → Agregar nuevo paciente.'
        );
      }
    } catch {
      const actuales = useHistoriasStore.getState().historias;
      setErrorSync(
        actuales.length > 0
          ? 'Sin conexión. Mostrando datos guardados en este equipo.'
          : 'No se pudo cargar el listado de pacientes desde el servidor.'
      );
    } finally {
      setCargando(false);
    }
  }, [setHistorias, setSeguimientos, setCitas, setMedicos]);

  useEffect(() => {
    void refrescar();
  }, [refrescar]);

  return { cargando, errorSync, refrescar };
}
