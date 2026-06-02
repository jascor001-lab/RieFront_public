'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi, mensajeErrorApi } from '@/lib/clientFetch';

export function useBackendStatus() {
  const [conectado, setConectado] = useState<boolean | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [comprobando, setComprobando] = useState(false);

  const comprobar = useCallback(async () => {
    setComprobando(true);
    try {
      const res = await fetchApi('/api/paciente', { method: 'GET' });
      if (res.ok) {
        setConectado(true);
        setMensaje('');
        return true;
      }
      const msg = await mensajeErrorApi(
        res,
        'El servidor respondió con error al cargar pacientes.'
      );
      setConectado(false);
      setMensaje(msg);
      return false;
    } catch {
      setConectado(false);
      setMensaje(
        'No se pudo contactar al API. Inicie el backend Nest y configure BACKEND_ORIGIN en .env.local (ej. http://localhost:3006). Reinicie npm run dev después.'
      );
      return false;
    } finally {
      setComprobando(false);
    }
  }, []);

  useEffect(() => {
    void comprobar();
  }, [comprobar]);

  return { conectado, mensaje, comprobando, comprobar };
}
