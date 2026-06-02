'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi } from '@/lib/clientFetch';
import { parseCatalogoMaestro, type CatalogoMaestroItem } from '@/lib/catalogoTablasMaestras';

type Opciones = { especialidadId: string; enabled?: boolean };

/** Terapias específicas según especialidad (`GET .../terapia/especialidad/:id`). */
export function useTerapiasPorEspecialidad({ especialidadId, enabled = true }: Opciones) {
  const [items, setItems] = useState<CatalogoMaestroItem[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const refrescar = useCallback(async () => {
    const id = especialidadId.trim();
    if (!id) {
      setItems([]);
      setError('');
      setCargando(false);
      return;
    }
    setCargando(true);
    setError('');
    try {
      const res = await fetchApi(
        `/api/tablas-maestras/terapia/especialidad/${encodeURIComponent(id)}`,
        { method: 'GET' }
      );
      const body = await res.json().catch(() => []);
      if (!res.ok) {
        setItems([]);
        setError(
          typeof body === 'object' && body && 'message' in body
            ? String((body as { message: string }).message)
            : `No se pudieron cargar terapias (código ${res.status})`
        );
        return;
      }
      setItems(parseCatalogoMaestro(body, { idKeys: ['id', 'id_terapia', 'terapia_id'] }));
    } catch {
      setItems([]);
      setError('Error de conexión al cargar terapias específicas.');
    } finally {
      setCargando(false);
    }
  }, [especialidadId]);

  useEffect(() => {
    if (!enabled) {
      setCargando(false);
      return;
    }
    void refrescar();
  }, [enabled, refrescar]);

  return { items, cargando, error, refrescar };
}
