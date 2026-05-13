import { create } from 'zustand';
import { citasData, parseFechaDDMMYYYY, type Cita } from '@/data/citasMock';

type CitasState = {
  citas: Cita[];
  setCitas: (citas: Cita[]) => void;
  addCita: (cita: Cita) => void;
  updateCita: (id: number, patch: Partial<Cita>) => void;
};

function ordenarPorProximidad(citas: Cita[]): Cita[] {
  return [...citas].sort((a, b) => {
    const da = parseFechaDDMMYYYY(a.fecha)?.getTime() ?? 0;
    const db = parseFechaDDMMYYYY(b.fecha)?.getTime() ?? 0;
    if (da !== db) return da - db;
    return a.hora.localeCompare(b.hora);
  });
}

export const useCitasStore = create<CitasState>((set) => ({
  citas: ordenarPorProximidad(citasData),
  setCitas: (citas) => set({ citas: ordenarPorProximidad(citas) }),
  addCita: (cita) =>
    set((state) => {
      const existe = state.citas.some((c) => c.id === cita.id);
      const next = existe
        ? state.citas.map((c) => (c.id === cita.id ? { ...c, ...cita } : c))
        : [...state.citas, cita];
      return { citas: ordenarPorProximidad(next) };
    }),
  updateCita: (id, patch) =>
    set((state) => ({
      citas: ordenarPorProximidad(
        state.citas.map((c) => (c.id === id ? { ...c, ...patch } : c))
      ),
    })),
}));
