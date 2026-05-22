'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  buildPacientesRegistradosList,
  fetchMapasPacientesBackend,
  type PacienteRegistradoItem,
} from '@/lib/pacientesRegistrados';
import type { TipoDocumentoItem } from '@/lib/tipoDocumento';
import { useHistoriasStore } from '@/store/useHistoriasStore';

export function usePacientesRegistrados(tiposDocumento: TipoDocumentoItem[] = []) {
  const historias = useHistoriasStore((s) => s.historias);
  const [items, setItems] = useState<PacienteRegistradoItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const refrescar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const { admisionByDni, pacienteByDni } = await fetchMapasPacientesBackend();
      const lista = buildPacientesRegistradosList(
        admisionByDni,
        pacienteByDni,
        historias,
        tiposDocumento
      );
      setItems(lista);
      if (lista.length === 0) {
        setError('No hay pacientes registrados. Regístrelos en la pestaña Pacientes o Historias Clínicas.');
      }
    } catch {
      setError('No se pudo cargar el listado de pacientes.');
      setItems(buildPacientesRegistradosList({}, {}, historias, tiposDocumento));
    } finally {
      setCargando(false);
    }
  }, [historias, tiposDocumento]);

  useEffect(() => {
    void refrescar();
  }, [refrescar]);

  return { items, cargando, error, refrescar };
}
