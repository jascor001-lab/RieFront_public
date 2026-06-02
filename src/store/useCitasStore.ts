import { create } from 'zustand';
import { parseFechaDDMMYYYY, type Cita } from '@/data/citasMock';
import { normalizarSituacionCitaUi } from '@/lib/citaBd';

function normalizarCitas(citas: Cita[]): Cita[] {
  return citas.map((c) => ({
    ...c,
    estado: normalizarSituacionCitaUi(c.estado),
  }));
}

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
  citas: [],
  setCitas: (citas) => set({ citas: ordenarPorProximidad(normalizarCitas(citas)) }),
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
        normalizarCitas(
          state.citas.map((c) =>
            c.id === id
              ? {
                  ...c,
                  ...patch,
                  ...(patch.estado != null
                    ? { estado: normalizarSituacionCitaUi(patch.estado) }
                    : {}),
                }
              : c
          )
        )
      ),
    })),
}));
