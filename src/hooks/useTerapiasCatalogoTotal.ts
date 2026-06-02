'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi } from '@/lib/clientFetch';
import { parseCatalogoMaestro } from '@/lib/catalogoTablasMaestras';

/** Total de terapias específicas en catálogo (`GET /tablas-maestras/terapia`). */
export function useTerapiasCatalogoTotal(enabled = true) {
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(false);

  const refrescar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await fetchApi('/api/tablas-maestras/terapia', { method: 'GET' });
      const body = await res.json().catch(() => []);
      if (!res.ok) {
        setTotal(0);
        return;
      }
      setTotal(
        parseCatalogoMaestro(body, { idKeys: ['id', 'id_terapia', 'terapia_id'] }).length
      );
    } catch {
      setTotal(0);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refrescar();
  }, [enabled, refrescar]);

  return { total, cargando, refrescar };
}
