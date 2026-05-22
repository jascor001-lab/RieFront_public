'use client';

import { useCallback, useRef, useState } from 'react';
import {
  buscarEnfermedadesIcd,
  type IcdEnfermedadItem,
  type IcdSearchMeta,
} from '@/lib/icdApi';

export const ICD_MIN_QUERY = 2;

export function useIcdSearch() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<IcdEnfermedadItem[]>([]);
  const [meta, setMeta] = useState<IcdSearchMeta | null>(null);
  const [cargando, setCargando] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [error, setError] = useState('');
  const [buscado, setBuscado] = useState(false);
  const reqId = useRef(0);

  const ejecutarBusqueda = useCallback(async (q: string, page: number, append: boolean) => {
    const term = q.trim();
    if (term.length < ICD_MIN_QUERY) {
      setItems([]);
      setMeta(null);
      setError(`Escriba al menos ${ICD_MIN_QUERY} caracteres para buscar.`);
      setCargando(false);
      setCargandoMas(false);
      return;
    }

    const id = ++reqId.current;
    if (append) setCargandoMas(true);
    else setCargando(true);
    setError('');

    try {
      const res = await buscarEnfermedadesIcd(term, page);
      if (id !== reqId.current) return;
      setMeta(res.meta);
      setItems((prev) => (append ? [...prev, ...res.items] : res.items));
      setBuscado(true);
    } catch (err) {
      if (id !== reqId.current) return;
      setItems([]);
      setMeta(null);
      setError(err instanceof Error ? err.message : 'Error al buscar diagnósticos CIE');
      setBuscado(true);
    } finally {
      if (id === reqId.current) {
        setCargando(false);
        setCargandoMas(false);
      }
    }
  }, []);

  /** Dispara la búsqueda en OMS (solo al pulsar la lupa o Enter). */
  const buscar = useCallback(() => {
    void ejecutarBusqueda(query, 1, false);
  }, [query, ejecutarBusqueda]);

  const cargarMas = useCallback(() => {
    if (!meta || meta.currentPage >= meta.totalPages || cargando || cargandoMas) return;
    void ejecutarBusqueda(query, meta.currentPage + 1, true);
  }, [meta, query, cargando, cargandoMas, ejecutarBusqueda]);

  const actualizarQuery = useCallback((value: string) => {
    reqId.current += 1;
    setQuery(value);
    setBuscado(false);
    setItems([]);
    setMeta(null);
    setError('');
    setCargando(false);
    setCargandoMas(false);
  }, []);

  const reset = useCallback(() => {
    actualizarQuery('');
  }, [actualizarQuery]);

  return {
    query,
    setQuery: actualizarQuery,
    items,
    meta,
    cargando,
    cargandoMas,
    error,
    buscado,
    buscar,
    cargarMas,
    reset,
    hayMas: meta != null && meta.currentPage < meta.totalPages,
  };
}
