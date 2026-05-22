'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  esRespuestaStubCatalogoMedicamento,
  parseCatalogoMedicamentoApi,
  type CatalogoMedicamentoItem,
} from '@/lib/catalogoMedicamentoApi';
import { fusionarCatalogoMedicamentoConDefault } from '@/lib/catalogoMedicamentoDefault';

/** Catálogo vía `/api/medicamento` (GET con fallback POST). */
export function useCatalogoMedicamento() {
  const [items, setItems] = useState<CatalogoMedicamentoItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [usandoDefault, setUsandoDefault] = useState(false);

  const refrescar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      let body: unknown = null;
      let ok = false;

      const getRes = await fetch('/api/medicamento', { method: 'GET', cache: 'no-store' });
      if (getRes.ok) {
        body = await getRes.json().catch(() => null);
        ok = true;
      }

      if (!ok || esRespuestaStubCatalogoMedicamento(body)) {
        const postRes = await fetch('/api/medicamento', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
          cache: 'no-store',
        });
        if (postRes.ok) {
          body = await postRes.json().catch(() => null);
          ok = true;
        }
      }

      if (!ok) {
        setUsandoDefault(true);
        setError('No se pudo cargar el catálogo del servidor. Se usa el catálogo de referencia.');
        setItems(fusionarCatalogoMedicamentoConDefault([]));
        return;
      }

      const stub = esRespuestaStubCatalogoMedicamento(body);
      const parsed = stub ? [] : parseCatalogoMedicamentoApi(body);
      setUsandoDefault(stub || parsed.length === 0);
      setError('');
      setItems(fusionarCatalogoMedicamentoConDefault(parsed));
    } catch {
      setUsandoDefault(true);
      setError('Error de conexión al cargar medicamentos.');
      setItems(fusionarCatalogoMedicamentoConDefault([]));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void refrescar();
  }, [refrescar]);

  return { items, cargando, error, usandoDefault, refrescar };
}
