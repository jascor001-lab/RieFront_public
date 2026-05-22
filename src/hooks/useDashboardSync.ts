'use client';

import { useEffect } from 'react';
import {
  buildSeguimientosDesdeEvolucion,
  cargarHistoriasDesdeBackend,
  parseCitasApi,
  parseMedicosApi,
} from '@/lib/backendSync';
import { useCitasStore } from '@/store/useCitasStore';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useMedicosStore } from '@/store/useMedicosStore';

/** Carga datos del backend solo en el tablero principal (evita 4 peticiones en cada pantalla). */
export function useDashboardSync() {
  const setCitas = useCitasStore((s) => s.setCitas);
  const setHistorias = useHistoriasStore((s) => s.setHistorias);
  const setSeguimientos = useHistoriasStore((s) => s.setSeguimientos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      try {
        if (!cancelled) {
          const historiasMerged = await cargarHistoriasDesdeBackend(
            useHistoriasStore.getState().historias
          );
          setHistorias(historiasMerged);
          try {
            const evoRes = await fetch('/api/evolucion-clinica', { method: 'GET', cache: 'no-store' });
            if (evoRes.ok && !cancelled) {
              const evoBody = await evoRes.json().catch(() => []);
              setSeguimientos(buildSeguimientosDesdeEvolucion(evoBody, historiasMerged));
            }
          } catch {
            /* seguimientos opcionales */
          }
        }
      } catch {
        /* historias no disponibles */
      }

      try {
        const citasRes = await fetch('/api/cita', { method: 'GET', cache: 'no-store' });
        if (citasRes.ok && !cancelled) {
          const citasBody = await citasRes.json().catch(() => []);
          setCitas(parseCitasApi(citasBody));
        }
      } catch {
        /* citas no disponibles */
      }

      try {
        const medRes = await fetch('/api/medico', { method: 'GET', cache: 'no-store' });
        if (medRes.ok && !cancelled) {
          const medBody = await medRes.json().catch(() => []);
          setMedicos(parseMedicosApi(medBody, useMedicosStore.getState().medicos));
        }
      } catch {
        /* médicos no disponibles */
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [setCitas, setHistorias, setSeguimientos, setMedicos]);
}
