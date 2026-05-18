'use client';

import { useEffect } from 'react';
import {
  buildHistoriasDesdeAdmision,
  buildSeguimientosDesdeEvolucion,
  enriquecerHistoriasConEvolucion,
  parseCitasApi,
  parseMedicosApi,
} from '@/lib/backendSync';
import { useCitasStore } from '@/store/useCitasStore';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useMedicosStore } from '@/store/useMedicosStore';

export function BackendSync() {
  const setCitas = useCitasStore((s) => s.setCitas);
  const setHistorias = useHistoriasStore((s) => s.setHistorias);
  const setSeguimientos = useHistoriasStore((s) => s.setSeguimientos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      try {
        const admRes = await fetch('/api/admision', { method: 'GET', cache: 'no-store' });
        if (admRes.ok) {
          const admBody = await admRes.json().catch(() => []);
          const historiasActuales = useHistoriasStore.getState().historias;
          const historiasFromBackend = buildHistoriasDesdeAdmision(admBody, historiasActuales);
          if (!cancelled) {
            setHistorias(historiasFromBackend);
          }

          try {
            const evoRes = await fetch('/api/evolucion-clinica', { method: 'GET', cache: 'no-store' });
            if (evoRes.ok) {
              const evoBody = await evoRes.json().catch(() => []);
              const historiasEnriquecidas = enriquecerHistoriasConEvolucion(historiasFromBackend, evoBody);
              const seguimientos = buildSeguimientosDesdeEvolucion(evoBody, historiasEnriquecidas);
              if (!cancelled) setHistorias(historiasEnriquecidas);
              if (!cancelled) setSeguimientos(seguimientos);
            }
          } catch {
            // Sincronización de evoluciones opcional
          }
        }
      } catch {
        // Si admision falla, conservamos store local
      }

      try {
        const citasRes = await fetch('/api/cita', { method: 'GET', cache: 'no-store' });
        if (citasRes.ok) {
          const citasBody = await citasRes.json().catch(() => []);
          if (!cancelled) setCitas(parseCitasApi(citasBody));
        }
      } catch {
        // Si cita falla, conservamos store local
      }

      try {
        const medRes = await fetch('/api/medico', { method: 'GET', cache: 'no-store' });
        if (medRes.ok) {
          const medBody = await medRes.json().catch(() => []);
          if (!cancelled) setMedicos(parseMedicosApi(medBody, []));
        }
      } catch {
        // Si médicos falla, conservamos store local
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [setCitas, setHistorias, setSeguimientos, setMedicos]);

  return null;
}
