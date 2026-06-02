import { create } from 'zustand';

export type MedicoEstado = 'Activo' | 'Inactivo';

export type Medico = {
  id: number;
  /** UUID del registro en el backend (`GET/POST /api/medico`). */
  backendId?: string;
  nombres: string;
  apellidos: string;
  dni: string;
  cmp: string;
  especialidad: string;
  /** UUID o id del catálogo `/especialidad` (primera o legacy). */
  especialidadId?: string;
  /** Todas las especialidades asignadas en Nest. */
  especialidadesIds?: string[];
  /** Tabla maestra tipo de especialista (fonoaudiólogo, TO, etc.). */
  tipoEspecialistaId?: string;
  telefono: string;
  email: string;
  estado: MedicoEstado;
};

type MedicosState = {
  medicos: Medico[];
  setMedicos: (medicos: Medico[]) => void;
  addMedico: (medico: Omit<Medico, 'id'>) => number;
  updateMedico: (id: number, patch: Partial<Medico>) => void;
};

const initialMedicos: Medico[] = [];

export const useMedicosStore = create<MedicosState>((set) => ({
  medicos: initialMedicos,
  setMedicos: (medicos) => set({ medicos }),
  addMedico: (medico) => {
    let newId = 0;
    set((state) => {
      newId = state.medicos.length > 0 ? Math.max(...state.medicos.map((m) => m.id)) + 1 : 1;
      return { medicos: [...state.medicos, { ...medico, id: newId }] };
    });
    return newId;
  },
  updateMedico: (id, patch) =>
    set((state) => ({
      medicos: state.medicos.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    })),
}));
