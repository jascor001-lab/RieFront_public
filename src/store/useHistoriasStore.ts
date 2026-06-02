import { create } from 'zustand';
import { normalizarCodigoEvolucion } from '@/lib/evolucionBd';

export type HistoriaClinica = {
  id: number;
  codigo: string;
  paciente: string;
  edad: number;
  tipoDocumento?: string;
  dni: string;
  fechaIngreso: string;
  terapeuta: string;
  distrito: string;
  diagnostico: string;
  estado: 'Activa' | 'Cerrada' | 'En revisión';
  ultimaActualizacion: string;
  proximaEvaluacion: string;
  motivo: string;
  antecedentes: string;
  planTerapeutico: string;
  evolucion: string;
  resumenClinico?: string;
  genero?: string;
  telefono?: string;
  email?: string;
  fechaPrimeraConsulta?: string;
  /** JSON `ExpedienteTerapeutico` (5 módulos clínicos + detalle por sección). */
  expedienteJson?: string;
};

export type SeguimientoClinico = {
  id: string; // Ej: EV-2026-0001
  historiaId: number; // Referencia a HistoriaClinica.id
  fechaHora: string;
  medico: string;
  areaProcedencia: string;
  tipoAtencion: string;
  subjetivo: string;
  objetivo: string;
  evaluacion: string;
  plan: string;
  observaciones: string;
  asistioSesion?: boolean;
};

export type SeguimientoClinicoInput = Omit<SeguimientoClinico, 'id'> & { id?: string };

interface HistoriasState {
  historias: HistoriaClinica[];
  seguimientos: SeguimientoClinico[];
  setHistorias: (historias: HistoriaClinica[]) => void;
  setSeguimientos: (seguimientos: SeguimientoClinico[]) => void;
  addHistoria: (historia: Omit<HistoriaClinica, 'id'>) => number;
  updateHistoria: (id: number, historiaActualizada: Partial<HistoriaClinica>) => void;
  addSeguimiento: (seguimiento: SeguimientoClinicoInput) => void;
}

export const useHistoriasStore = create<HistoriasState>((set) => ({
  historias: [],
  seguimientos: [],
  setHistorias: (historias) => set({ historias }),
  setSeguimientos: (seguimientos) => set({ seguimientos }),
  addHistoria: (historiaParaAgregar) => {
    let newId = 0;
    set((state) => {
      newId = state.historias.length > 0
        ? Math.max(...state.historias.map(h => h.id)) + 1
        : 1;

      return {
        historias: [...state.historias, { ...historiaParaAgregar, id: newId }],
      };
    });
    return newId;
  },
  addSeguimiento: (seguimiento) => set((state) => {
    const { id: idOpcional, ...rest } = seguimiento;
    const candidato = idOpcional?.trim();
    let newId: string;
    const evLegacy = candidato?.match(/^EV-(\d{4})-(\d+)$/i);
    if (evLegacy) {
      newId = `EV-${evLegacy[2].padStart(4, '0')}`;
    } else if (candidato?.match(/^EV-(\d+)$/i)) {
      const m = candidato.match(/^EV-(\d+)$/i)!;
      newId = `EV-${m[1].padStart(4, '0')}`;
    } else {
      const hid = rest.historiaId;
      const n = state.seguimientos.filter((x) => x.historiaId === hid).length;
      newId = `EV-${String(n + 1).padStart(4, '0')}`;
    }
    const final = { ...rest, id: newId } as SeguimientoClinico;
    const evKey = normalizarCodigoEvolucion(final.id);
    const sinDuplicadoEv =
      evKey != null
        ? state.seguimientos.filter(
            (s) =>
              !(
                s.historiaId === final.historiaId &&
                normalizarCodigoEvolucion(s.id) === evKey
              )
          )
        : state.seguimientos;

    return {
      seguimientos: [...sinDuplicadoEv, final],
    };
  }),
  updateHistoria: (id, historiaActualizada) => set((state) => ({
    historias: state.historias.map(h =>
      h.id === id ? { ...h, ...historiaActualizada } : h
    )
  })),
}));
