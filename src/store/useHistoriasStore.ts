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

const initialHistorias: HistoriaClinica[] = [
  {
    id: 1, codigo: 'HC-2026-0001', paciente: 'Luciana Díaz García', edad: 8, tipoDocumento: 'DNI', dni: '65325466',
    fechaIngreso: '10/05/2026', terapeuta: 'Andrea Molinelli', distrito: 'La Molina',
    diagnostico: 'Trastorno del lenguaje expresivo',
    estado: 'Activa', ultimaActualizacion: '22/04/2026',
    proximaEvaluacion: '15/06/2026',
    motivo: 'Dificultades en la expresión verbal y comprensión de instrucciones complejas. Referida por el colegio.',
    antecedentes: 'Parto a término sin complicaciones. Desarrollo motor normal. Retraso en inicio del habla (primeras palabras a los 24 meses). Sin antecedentes familiares relevantes.',
    planTerapeutico: 'Plan de tratamiento clínico con sesiones de control, ejercicios de articulación y coordinación con la escuela.',
    evolucion: 'Mejora notable en articulación de fonemas /r/ y /s/. Incremento de vocabulario en un 30%. Sigue requiriendo apoyo en oraciones complejas.',
  },
  {
    id: 2, codigo: 'HC-2026-0002', paciente: 'Carlos Mendoza Ruiz', edad: 6, tipoDocumento: 'DNI', dni: '71234567',
    fechaIngreso: '15/03/2026', terapeuta: 'María Fernanda', distrito: 'Miraflores',
    diagnostico: 'Trastorno por Déficit de Atención e Hiperactividad (TDAH)',
    estado: 'Activa', ultimaActualizacion: '23/04/2026',
    proximaEvaluacion: '01/07/2026',
    motivo: 'Dificultades de atención en el aula, conducta impulsiva y dificultad para seguir instrucciones. Referido por neuropediatra.',
    antecedentes: 'Embarazo controlado. Parto por cesárea. Desarrollo motor dentro de lo esperado. Padre con diagnóstico de TDAH en la infancia.',
    planTerapeutico: 'Plan clínico semanal con estrategias de autorregulación y coordinación con padres/colegio.',
    evolucion: 'Mejora en la atención sostenida en sesiones (hasta 15 min). Se continúa trabajando en el manejo de impulsos. Padres reportan mejoría en casa.',
  },
  {
    id: 3, codigo: 'HC-2026-0003', paciente: 'Ana Torres Vega', edad: 5, tipoDocumento: 'DNI', dni: '72345678',
    fechaIngreso: '01/02/2026', terapeuta: 'Patricia Sánchez', distrito: 'San Borja',
    diagnostico: 'Trastorno del procesamiento sensorial',
    estado: 'Activa', ultimaActualizacion: '20/04/2026',
    proximaEvaluacion: '20/05/2026',
    motivo: 'Hipersensibilidad táctil y auditiva. Dificultad para participar en actividades grupales. Rechaza ciertas texturas de alimentos.',
    antecedentes: 'Sin complicaciones perinatales. Alergias alimentarias (gluten). Madre con sensibilidad sensorial.',
    planTerapeutico: 'Plan de manejo clínico sensorial con controles periódicos, pauta domiciliaria y desensibilización progresiva.',
    evolucion: 'Tolerancia a texturas ha mejorado (ahora acepta 3 alimentos nuevos). Menor reactividad al ruido en ambiente controlado.',
  },
  {
    id: 4, codigo: 'HC-2026-0004', paciente: 'Diego Ramírez Luna', edad: 10, tipoDocumento: 'DNI', dni: '60123456',
    fechaIngreso: '05/01/2025', terapeuta: 'Andrea Molinelli', distrito: 'Surco',
    diagnostico: 'Dislexia',
    estado: 'Activa', ultimaActualizacion: '24/04/2026',
    proximaEvaluacion: '10/06/2026',
    motivo: 'Dificultades en lectura y escritura. Confusión de letras y omisión de palabras al leer. Rendimiento escolar por debajo de lo esperado.',
    antecedentes: 'Desarrollo general normal. Tío materno con dificultades similares. Evaluación neuropsicológica confirma dislexia.',
    planTerapeutico: 'Plan clínico de lectoescritura con método multisensorial y coordinación escolar para evaluaciones adaptadas.',
    evolucion: 'Velocidad de lectura mejoró un 40%. Errores de escritura reducidos. Mejor autoestima académica. Se mantiene apoyo para comprensión lectora.',
  },
  {
    id: 5, codigo: 'HC-2026-0005', paciente: 'Valentina Flores Díaz', edad: 7, tipoDocumento: 'DNI', dni: '70987654',
    fechaIngreso: '20/11/2025', terapeuta: 'María Fernanda', distrito: 'San Isidro',
    diagnostico: 'Ansiedad infantil',
    estado: 'En revisión', ultimaActualizacion: '21/04/2026',
    proximaEvaluacion: '30/04/2026',
    motivo: 'Temores excesivos para su edad, dificultad para dormir sola, llanto frecuente al separarse de los padres.',
    antecedentes: 'Padres divorciados (separación hace 1 año). Madre con antecedente de ansiedad generalizada. Cambio de colegio reciente.',
    planTerapeutico: 'Plan de manejo clínico adaptado con técnicas de relajación, respiración y orientación a padres.',
    evolucion: 'Menor frecuencia de episodios de llanto. Duerme sola 4 noches/semana (antes 0). Se evalúa reducir frecuencia de sesiones.',
  },
  {
    id: 6, codigo: 'HC-2026-0006', paciente: 'Isabella López Cruz', edad: 9, tipoDocumento: 'DNI', dni: '64567890',
    fechaIngreso: '10/06/2024', terapeuta: 'Andrea Molinelli', distrito: 'La Molina',
    diagnostico: 'Trastorno de articulación del habla',
    estado: 'Cerrada', ultimaActualizacion: '01/03/2026',
    proximaEvaluacion: '-',
    motivo: 'Dificultades en la pronunciación de fonemas /r/, /rr/, /s/ y grupos consonánticos.',
    antecedentes: 'Otitis media recurrente en primera infancia. Uso de tubitos de ventilación a los 2 años. Sin otros antecedentes relevantes.',
    planTerapeutico: 'Manejo clínico completado. Fonemas corregidos y alta por evolución favorable.',
    evolucion: 'Alta clínica. Evolución favorable y sin necesidad de seguimiento adicional.',
  },
];

export const useHistoriasStore = create<HistoriasState>((set) => ({
  historias: initialHistorias,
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
