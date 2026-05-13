import { create } from 'zustand';

export type MedicoEstado = 'Activo' | 'Inactivo';

export type Medico = {
  id: number;
  nombres: string;
  apellidos: string;
  dni: string;
  cmp: string;
  especialidad: string;
  fechaNacimiento: string;
  edad: number;
  telefono: string;
  email: string;
  estado: MedicoEstado;
};

type MedicosState = {
  medicos: Medico[];
  addMedico: (medico: Omit<Medico, 'id'>) => number;
  updateMedico: (id: number, patch: Partial<Medico>) => void;
};

const initialMedicos: Medico[] = [
  {
    id: 1,
    nombres: 'Andrea',
    apellidos: 'Molinelli',
    dni: '45195516',
    cmp: 'MED-003',
    especialidad: 'Neurologia',
    fechaNacimiento: '1987-04-14',
    edad: 39,
    telefono: '96048870',
    email: 'andrea@molirie.com',
    estado: 'Activo',
  },
];

export const useMedicosStore = create<MedicosState>((set) => ({
  medicos: initialMedicos,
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
