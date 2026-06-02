'use client';

import { useCallback, useEffect, useState } from 'react';
import { OPCIONES_EJE_TERAPIA } from '@/lib/catalogoEjeTerapia';
import { fetchApi } from '@/lib/clientFetch';
import { parseCatalogoMaestro, type CatalogoMaestroItem } from '@/lib/catalogoTablasMaestras';

const FALLBACK: CatalogoMaestroItem[] = OPCIONES_EJE_TERAPIA.map((o) => ({
  id: o.value,
  nombre: o.label,
  codigo: o.codigo,
  activo: true,
}));

/** Tipos de especialista (`GET /tablas-maestras/tipo-especialista`). */
export function useTipoEspecialistaCatalogo(options?: { enabled?: boolean }) {
  const enabled = options?.enabled !== false;
  const [items, setItems] = useState<CatalogoMaestroItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [usandoFallback, setUsandoFallback] = useState(false);

  const refrescar = useCallback(async () => {
    setCargando(true);
    setError('');
    setUsandoFallback(false);
    try {
      const res = await fetchApi('/api/tablas-maestras/tipo-especialista', { method: 'GET' });
      const body = await res.json().catch(() => []);
      const parsed = parseCatalogoMaestro(body, {
        idKeys: ['id', 'id_tipo_especialista', 'tipo_especialista_id'],
      }).filter((x) => x.activo);

      if (parsed.length > 0) {
        setItems(parsed);
        return;
      }

      setItems(FALLBACK);
      setUsandoFallback(true);
      if (!res.ok) {
        setError(
          typeof body === 'object' && body && 'message' in body
            ? String((body as { message: string }).message)
            : `Catálogo no disponible (código ${res.status}). Se usa referencia local.`
        );
      }
    } catch {
      setItems(FALLBACK);
      setUsandoFallback(true);
      setError('Sin conexión al catálogo de tipos de especialista. Se usa referencia local.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setCargando(false);
      return;
    }
    void refrescar();
  }, [enabled, refrescar]);

  return { items, cargando, error, usandoFallback, refrescar };
}
