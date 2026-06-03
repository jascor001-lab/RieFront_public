'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi, mensajeErrorApi } from '@/lib/clientFetch';
import { useBackendReachabilityStore } from '@/store/useBackendReachabilityStore';

export function useBackendStatus() {
  const conectado = useBackendReachabilityStore((s) => s.conectado);
  const mensaje = useBackendReachabilityStore((s) => s.mensaje);
  const [comprobando, setComprobando] = useState(false);

  const comprobar = useCallback(async () => {
    setComprobando(true);
    const reach = useBackendReachabilityStore.getState();
    try {
      const res = await fetchApi('/api/paciente', { method: 'GET' }, { bypassOffline: true });
      if (res.ok) {
        reach.marcarOnline();
        return true;
      }
      const msg = await mensajeErrorApi(
        res,
        'El servidor respondió con error al cargar pacientes.'
      );
      reach.marcarOffline(msg);
      return false;
    } catch {
      reach.marcarOffline(
        'No se pudo contactar al API. Puede seguir usando el sistema con datos en caché.'
      );
      return false;
    } finally {
      setComprobando(false);
    }
  }, []);

  useEffect(() => {
    if (conectado === null) {
      void comprobar();
    }
  }, [comprobar, conectado]);

  return { conectado, mensaje, comprobando, comprobar };
}
