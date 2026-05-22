'use client';

import { useCallback, useEffect, useState } from 'react';
import { fusionarEspecialidadesConDefault } from '@/lib/catalogoEspecialidadDefault';
import {
  esRespuestaStubEspecialidad,
  parseEspecialidadesApi,
  type EspecialidadItem,
} from '@/lib/especialidadApi';

type Opciones = { enabled?: boolean };

/** Catálogo GET/POST `/api/especialidad` (compartido por médicos, citas y seguimiento). */
export function useEspecialidadesCatalogo(options?: Opciones) {
  const enabled = options?.enabled !== false;
  const [items, setItems] = useState<EspecialidadItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [usandoDefault, setUsandoDefault] = useState(false);

  const refrescar = useCallback(async () => {
    setCargando(true);
    setError('');
    setUsandoDefault(false);

    const aplicarBody = (body: unknown): number => {
      const stub = esRespuestaStubEspecialidad(body);
      const parsed = stub ? [] : parseEspecialidadesApi(body).filter((e) => e.activo);
      const merged = fusionarEspecialidadesConDefault(parsed);
      setItems(merged);
      setUsandoDefault(stub || parsed.length === 0);
      return parsed.length;
    };

    try {
      let count = 0;
      let lastStatus = 0;

      const getRes = await fetch('/api/especialidad', { method: 'GET', cache: 'no-store' });
      lastStatus = getRes.status;
      if (getRes.ok) {
        const body = await getRes.json().catch(() => []);
        count = aplicarBody(body);
      }

      if (count === 0) {
        const postRes = await fetch('/api/especialidad', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
          cache: 'no-store',
        });
        lastStatus = postRes.status;
        if (postRes.ok) {
          const body = await postRes.json().catch(() => []);
          count = aplicarBody(body);
        }
      }

      if (count === 0) {
        aplicarBody([]);
        if (!getRes.ok && lastStatus === 503) {
          setError(
            'Configure BACKEND_ORIGIN en .env.local (ej. http://localhost:3006) y reinicie Next.js.'
          );
        } else if (!getRes.ok) {
          setError(
            `No se pudo cargar el catálogo de especialidades (código ${lastStatus || 'sin conexión'}). Se usa el catálogo de referencia.`
          );
        } else {
          setError(
            'No se interpretaron especialidades del servidor. Se usa el catálogo de referencia.'
          );
        }
      } else {
        setError('');
        setUsandoDefault(false);
      }
    } catch {
      aplicarBody([]);
      setError(
        'Error de conexión al cargar especialidades. Verifique que el backend Nest esté activo.'
      );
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
  }, [refrescar, enabled]);

  return { items, cargando, error, usandoDefault, refrescar };
}
