'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  esRespuestaStubCatalogoAlergia,
  parseCatalogoAlergiaApi,
  type CatalogoAlergiaItem,
} from '@/lib/catalogoAlergiaApi';
import { fusionarCatalogoConDefault } from '@/lib/catalogoAlergiaDefault';

/** Catálogo vía `POST /api/catalogo-alergia` (con fallback GET). */
export function useCatalogoAlergia() {
  const [items, setItems] = useState<CatalogoAlergiaItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [usandoDefault, setUsandoDefault] = useState(false);

  const refrescar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      let body: unknown = null;
      let ok = false;

      const postRes = await fetch('/api/catalogo-alergia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        cache: 'no-store',
      });
      if (postRes.ok) {
        body = await postRes.json().catch(() => null);
        ok = true;
      }

      if (!ok || esRespuestaStubCatalogoAlergia(body)) {
        const getRes = await fetch('/api/catalogo-alergia', { method: 'GET', cache: 'no-store' });
        if (getRes.ok) {
          body = await getRes.json().catch(() => null);
          ok = true;
        }
      }

      if (!ok) {
        setUsandoDefault(true);
        setError('No se pudo cargar el catálogo del servidor. Se usa el catálogo de referencia.');
        setItems(fusionarCatalogoConDefault([]));
        return;
      }

      const stub = esRespuestaStubCatalogoAlergia(body);
      const parsed = stub ? [] : parseCatalogoAlergiaApi(body);
      const merged = fusionarCatalogoConDefault(parsed);
      setUsandoDefault(stub || parsed.length === 0);
      if (stub) {
        setError('');
      } else if (parsed.length === 0) {
        setError('');
      } else {
        setError('');
      }
      setItems(merged);
    } catch {
      setUsandoDefault(true);
      setError('Error de conexión al cargar tipos de alergia.');
      setItems(fusionarCatalogoConDefault([]));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void refrescar();
  }, [refrescar]);

  return { items, cargando, error, usandoDefault, refrescar };
}
