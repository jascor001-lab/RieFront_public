'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi } from '@/lib/clientFetch';
import {
  apoderadosDesdeFilasApi,
  apoderadosDesdeHistoriasJson,
  mergeCatalogoApoderados,
  type ApoderadoCatalogoItem,
} from '@/lib/catalogoApoderado';
import { apoderadosDesdeContactoApi } from '@/lib/contactoApi';
import { useHistoriasStore } from '@/store/useHistoriasStore';

export function useCatalogoApoderado() {
  const historias = useHistoriasStore((s) => s.historias);
  const [items, setItems] = useState<ApoderadoCatalogoItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const refrescar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const fuentes: ApoderadoCatalogoItem[] = [...apoderadosDesdeHistoriasJson(historias)];

      const [contactoRes, admRes, pacRes] = await Promise.all([
        fetchApi('/api/contacto', { method: 'GET' }),
        fetchApi('/api/admision', { method: 'GET' }),
        fetchApi('/api/paciente', { method: 'GET' }),
      ]);

      if (contactoRes.ok) {
        fuentes.unshift(...apoderadosDesdeContactoApi(await contactoRes.json().catch(() => [])));
      }
      if (admRes.ok) {
        fuentes.push(...apoderadosDesdeFilasApi(await admRes.json().catch(() => [])));
      }
      if (pacRes.ok) {
        fuentes.push(...apoderadosDesdeFilasApi(await pacRes.json().catch(() => [])));
      }

      setItems(mergeCatalogoApoderados(fuentes));
    } catch {
      setError('No se pudo cargar el catálogo de apoderados.');
      setItems(mergeCatalogoApoderados(apoderadosDesdeHistoriasJson(historias)));
    } finally {
      setCargando(false);
    }
  }, [historias]);

  useEffect(() => {
    void refrescar();
  }, [refrescar]);

  return { items, cargando, error, refrescar };
}
