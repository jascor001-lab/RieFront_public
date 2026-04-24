// app/dashboard/historias-clinicas/page.tsx
'use client';

import { useState } from 'react';

type HistoriaClinica = {
  id: number;
  codigo: string;
  paciente: string;
  edad: number;
  dni: string;
  fechaIngreso: string;
  terapeuta: string;
  distrito: string;
  diagnostico: string;
  estado: 'Activa' | 'Cerrada' | 'En revisión';
  ultimaActualizacion: string;
  frecuencia: string;
  proximaEvaluacion: string;
  motivo: string;
  antecedentes: string;
  planTerapeutico: string;
  evolucion: string;
};

const historiasData: HistoriaClinica[] = [
  {
    id: 1, codigo: 'HC-2026-0001', paciente: 'Luciana Díaz García', edad: 8, dni: '65325466',
    fechaIngreso: '10/05/2026', terapeuta: 'Andrea Molinelli', distrito: 'La Molina',
    diagnostico: 'Trastorno del lenguaje expresivo',
    estado: 'Activa', ultimaActualizacion: '22/04/2026', frecuencia: '2 sesiones/semana',
    proximaEvaluacion: '15/06/2026',
    motivo: 'Dificultades en la expresión verbal y comprensión de instrucciones complejas. Referida por el colegio.',
    antecedentes: 'Parto a término sin complicaciones. Desarrollo motor normal. Retraso en inicio del habla (primeras palabras a los 24 meses). Sin antecedentes familiares relevantes.',
    planTerapeutico: 'Terapia de lenguaje 2 veces por semana. Ejercicios de articulación y comprensión. Coordinación con escuela para adaptaciones curriculares.',
    evolucion: 'Mejora notable en articulación de fonemas /r/ y /s/. Incremento de vocabulario en un 30%. Sigue requiriendo apoyo en oraciones complejas.',
  },
  {
    id: 2, codigo: 'HC-2026-0002', paciente: 'Carlos Mendoza Ruiz', edad: 6, dni: '71234567',
    fechaIngreso: '15/03/2026', terapeuta: 'María Fernanda', distrito: 'Miraflores',
    diagnostico: 'Trastorno por Déficit de Atención e Hiperactividad (TDAH)',
    estado: 'Activa', ultimaActualizacion: '23/04/2026', frecuencia: '1 sesión/semana',
    proximaEvaluacion: '01/07/2026',
    motivo: 'Dificultades de atención en el aula, conducta impulsiva y dificultad para seguir instrucciones. Referido por neuropediatra.',
    antecedentes: 'Embarazo controlado. Parto por cesárea. Desarrollo motor dentro de lo esperado. Padre con diagnóstico de TDAH en la infancia.',
    planTerapeutico: 'Terapia conductual semanal. Estrategias de autorregulación. Coordinación con padres y colegio para establecer rutinas y refuerzos positivos.',
    evolucion: 'Mejora en la atención sostenida en sesiones (hasta 15 min). Se continúa trabajando en el manejo de impulsos. Padres reportan mejoría en casa.',
  },
  {
    id: 3, codigo: 'HC-2026-0003', paciente: 'Ana Torres Vega', edad: 5, dni: '72345678',
    fechaIngreso: '01/02/2026', terapeuta: 'Patricia Sánchez', distrito: 'San Borja',
    diagnostico: 'Trastorno del procesamiento sensorial',
    estado: 'Activa', ultimaActualizacion: '20/04/2026', frecuencia: '2 sesiones/semana',
    proximaEvaluacion: '20/05/2026',
    motivo: 'Hipersensibilidad táctil y auditiva. Dificultad para participar en actividades grupales. Rechaza ciertas texturas de alimentos.',
    antecedentes: 'Sin complicaciones perinatales. Alergias alimentarias (gluten). Madre con sensibilidad sensorial.',
    planTerapeutico: 'Terapia de integración sensorial 2 veces por semana. Dieta sensorial en casa. Desensibilización progresiva.',
    evolucion: 'Tolerancia a texturas ha mejorado (ahora acepta 3 alimentos nuevos). Menor reactividad al ruido en ambiente controlado.',
  },
  {
    id: 4, codigo: 'HC-2026-0004', paciente: 'Diego Ramírez Luna', edad: 10, dni: '60123456',
    fechaIngreso: '05/01/2025', terapeuta: 'Andrea Molinelli', distrito: 'Surco',
    diagnostico: 'Dislexia',
    estado: 'Activa', ultimaActualizacion: '24/04/2026', frecuencia: '2 sesiones/semana',
    proximaEvaluacion: '10/06/2026',
    motivo: 'Dificultades en lectura y escritura. Confusión de letras y omisión de palabras al leer. Rendimiento escolar por debajo de lo esperado.',
    antecedentes: 'Desarrollo general normal. Tío materno con dificultades similares. Evaluación neuropsicológica confirma dislexia.',
    planTerapeutico: 'Terapia especializada en lectoescritura. Método multisensorial (Orton-Gillingham). Coordinación con colegio para evaluaciones adaptadas.',
    evolucion: 'Velocidad de lectura mejoró un 40%. Errores de escritura reducidos. Mejor autoestima académica. Se mantiene apoyo para comprensión lectora.',
  },
  {
    id: 5, codigo: 'HC-2026-0005', paciente: 'Valentina Flores Díaz', edad: 7, dni: '70987654',
    fechaIngreso: '20/11/2025', terapeuta: 'María Fernanda', distrito: 'San Isidro',
    diagnostico: 'Ansiedad infantil',
    estado: 'En revisión', ultimaActualizacion: '21/04/2026', frecuencia: '1 sesión/semana',
    proximaEvaluacion: '30/04/2026',
    motivo: 'Temores excesivos para su edad, dificultad para dormir sola, llanto frecuente al separarse de los padres.',
    antecedentes: 'Padres divorciados (separación hace 1 año). Madre con antecedente de ansiedad generalizada. Cambio de colegio reciente.',
    planTerapeutico: 'Terapia cognitivo-conductual adaptada. Técnicas de relajación y respiración. Terapia de juego. Orientación a padres.',
    evolucion: 'Menor frecuencia de episodios de llanto. Duerme sola 4 noches/semana (antes 0). Se evalúa reducir frecuencia de sesiones.',
  },
  {
    id: 6, codigo: 'HC-2026-0006', paciente: 'Isabella López Cruz', edad: 9, dni: '64567890',
    fechaIngreso: '10/06/2024', terapeuta: 'Andrea Molinelli', distrito: 'La Molina',
    diagnostico: 'Trastorno de articulación del habla',
    estado: 'Cerrada', ultimaActualizacion: '01/03/2026', frecuencia: '-',
    proximaEvaluacion: '-',
    motivo: 'Dificultades en la pronunciación de fonemas /r/, /rr/, /s/ y grupos consonánticos.',
    antecedentes: 'Otitis media recurrente en primera infancia. Uso de tubitos de ventilación a los 2 años. Sin otros antecedentes relevantes.',
    planTerapeutico: 'Completado. 42 sesiones de terapia de articulación. Fonemas corregidos exitosamente.',
    evolucion: 'Alta terapéutica. Todos los fonemas trabajados producidos correctamente en habla espontánea. Sin necesidad de seguimiento adicional.',
  },
];

const estadoStyles: Record<string, string> = {
  'Activa': 'bg-green-100 text-green-700',
  'Cerrada': 'bg-gray-100 text-gray-600',
  'En revisión': 'bg-yellow-100 text-yellow-700',
};

export default function HistoriasClinicasPage() {
  const [filtroEstado, setFiltroEstado] = useState<string>('Todas');
  const [selectedHistoria, setSelectedHistoria] = useState<HistoriaClinica | null>(null);
  const [tabActiva, setTabActiva] = useState('motivo');

  const historiasFiltradas = filtroEstado === 'Todas'
    ? historiasData
    : historiasData.filter(h => h.estado === filtroEstado);

  const tabs = [
    { key: 'motivo', label: 'Motivo' },
    { key: 'antecedentes', label: 'Antecedentes' },
    { key: 'diagnostico', label: 'Diagnóstico' },
    { key: 'plan', label: 'Plan' },
    { key: 'evolucion', label: 'Evolución' },
  ];

  const getTabContent = (h: HistoriaClinica) => {
    switch (tabActiva) {
      case 'motivo': return h.motivo;
      case 'antecedentes': return h.antecedentes;
      case 'diagnostico': return h.diagnostico;
      case 'plan': return h.planTerapeutico;
      case 'evolucion': return h.evolucion;
      default: return '';
    }
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Historias Clínicas</h1>
          <p className="text-sm text-gray-500 mt-1">
            La historia clínica es el documento legal y confidencial que registra toda la información médica y terapéutica del paciente.
            Incluye datos personales, motivo de consulta, antecedentes, evaluaciones, diagnósticos, plan de tratamiento y evolución.
          </p>
        </div>
        <button className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm shrink-0">
          + Nueva Historia
        </button>
      </div>

      {/* Info Card */}
      <div className="bg-gradient-to-r from-emerald-50 to-green-50 border border-green-200/60 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <span className="text-2xl">📋</span>
          <div>
            <h3 className="font-semibold text-green-800 text-sm">¿Qué es una Historia Clínica?</h3>
            <p className="text-sm text-green-700/80 mt-1">
              Es el registro integral de la atención terapéutica de cada paciente. Documenta el motivo de consulta,
              antecedentes de salud, evaluaciones realizadas, diagnóstico clínico, plan de intervención y la evolución
              del tratamiento. Es un documento confidencial protegido por la ley de protección de datos del paciente.
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total historias', value: historiasData.length.toString(), icon: '📋', bg: 'from-green-50 to-green-100/50', textColor: 'text-green-700' },
          { label: 'Activas', value: historiasData.filter(h => h.estado === 'Activa').length.toString(), icon: '✅', bg: 'from-blue-50 to-blue-100/50', textColor: 'text-blue-700' },
          { label: 'En revisión', value: historiasData.filter(h => h.estado === 'En revisión').length.toString(), icon: '🔍', bg: 'from-yellow-50 to-yellow-100/50', textColor: 'text-yellow-700' },
          { label: 'Cerradas', value: historiasData.filter(h => h.estado === 'Cerrada').length.toString(), icon: '📁', bg: 'from-gray-50 to-gray-100/50', textColor: 'text-gray-600' },
        ].map((stat, i) => (
          <div key={i} className={`bg-gradient-to-br ${stat.bg} border border-gray-100 rounded-2xl p-4 shadow-sm`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
                <p className={`text-2xl font-bold mt-1 ${stat.textColor}`}>{stat.value}</p>
              </div>
              <span className="text-2xl">{stat.icon}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {['Todas', 'Activa', 'En revisión', 'Cerrada'].map((e) => (
          <button
            key={e}
            onClick={() => setFiltroEstado(e)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
              filtroEstado === e
                ? 'bg-green-600 text-white shadow-md'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-green-300'
            }`}
          >
            {e}
          </button>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left - Table */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80">
                <tr className="text-gray-500 text-xs uppercase tracking-wider">
                  <th className="p-4 text-left font-medium">Código</th>
                  <th className="p-4 text-left font-medium">Paciente</th>
                  <th className="p-4 text-left font-medium">Diagnóstico</th>
                  <th className="p-4 text-left font-medium">Terapeuta</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                  <th className="p-4 text-left font-medium">Actualización</th>
                </tr>
              </thead>
              <tbody>
                {historiasFiltradas.map((h) => (
                  <tr
                    key={h.id}
                    className={`border-t border-gray-50 hover:bg-green-50/30 transition-colors cursor-pointer ${
                      selectedHistoria?.id === h.id ? 'bg-green-50/50' : ''
                    }`}
                    onClick={() => { setSelectedHistoria(h); setTabActiva('motivo'); }}
                  >
                    <td className="p-4">
                      <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded-lg text-gray-600">{h.codigo}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                          {h.paciente.split(' ').map(n => n[0]).slice(0, 2).join('')}
                        </div>
                        <span className="font-medium text-gray-700">{h.paciente}</span>
                      </div>
                    </td>
                    <td className="p-4 text-gray-600 max-w-[150px] truncate">{h.diagnostico}</td>
                    <td className="p-4 text-gray-600">{h.terapeuta}</td>
                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[h.estado]}`}>
                        {h.estado}
                      </span>
                    </td>
                    <td className="p-4 text-gray-400 text-xs">{h.ultimaActualizacion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right - Detail Panel */}
        <div className="space-y-4">
          {selectedHistoria ? (
            <>
              {/* Patient Info */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-xs bg-green-100 text-green-700 px-2 py-1 rounded-lg">{selectedHistoria.codigo}</span>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedHistoria.estado]}`}>
                    {selectedHistoria.estado}
                  </span>
                </div>

                <h3 className="font-semibold text-gray-800 text-lg">{selectedHistoria.paciente}</h3>
                <p className="text-sm text-gray-500 mt-1">{selectedHistoria.edad} años • DNI: {selectedHistoria.dni}</p>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  {[
                    { label: 'Ingreso', value: selectedHistoria.fechaIngreso },
                    { label: 'Terapeuta', value: selectedHistoria.terapeuta },
                    { label: 'Distrito', value: selectedHistoria.distrito },
                    { label: 'Frecuencia', value: selectedHistoria.frecuencia },
                  ].map((item, i) => (
                    <div key={i} className="bg-gray-50 rounded-xl p-2.5">
                      <p className="text-[10px] text-gray-400 uppercase tracking-wider">{item.label}</p>
                      <p className="text-sm font-medium text-gray-700 mt-0.5">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Clinical Tabs */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="flex border-b overflow-x-auto">
                  {tabs.map((tab) => (
                    <button
                      key={tab.key}
                      onClick={() => setTabActiva(tab.key)}
                      className={`px-4 py-3 text-xs font-medium whitespace-nowrap transition-colors ${
                        tabActiva === tab.key
                          ? 'text-green-700 border-b-2 border-green-600 bg-green-50/50'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="p-5">
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {getTabContent(selectedHistoria)}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <button className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors">
                  Descargar HC
                </button>
                <button className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors">
                  Editar
                </button>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="text-4xl mb-3">📋</div>
              <h3 className="font-semibold text-gray-700 mb-1">Selecciona una historia</h3>
              <p className="text-sm text-gray-400">
                Haz clic en una historia clínica de la tabla para ver su contenido completo.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
