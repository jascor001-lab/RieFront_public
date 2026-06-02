'use client';

import { useCallback, useEffect, useState } from 'react';
import { cargarHistoriasDesdeBackend } from '@/lib/backendSync';
import { useHistoriasStore } from '@/store/useHistoriasStore';

/** Sincroniza historias clínicas con pacientes/admisión del backend Nest. */
export function useHistoriasSync() {
  const setHistorias = useHistoriasStore((s) => s.setHistorias);
  const [cargando, setCargando] = useState(false);
  const [errorSync, setErrorSync] = useState('');

  const refrescar = useCallback(async () => {
    setCargando(true);
    setErrorSync('');
    try {
      const actuales = useHistoriasStore.getState().historias;
      const { historias: merged, errorSync: errApi } =
        await cargarHistoriasDesdeBackend(actuales);
      setHistorias(merged);
      if (errApi) {
        setErrorSync(errApi);
      } else if (merged.length === 0) {
        setErrorSync(
          'No hay pacientes registrados aún. Regístrelos en Pacientes → Agregar nuevo paciente.'
        );
      }
    } catch {
      setErrorSync('No se pudo cargar el listado de pacientes desde el servidor.');
    } finally {
      setCargando(false);
    }
  }, [setHistorias]);

  useEffect(() => {
    void refrescar();
  }, [refrescar]);

  return { cargando, errorSync, refrescar };
}
