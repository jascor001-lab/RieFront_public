// app/dashboard/reportes/page.tsx
'use client';

import { useState } from 'react';

type Reporte = {
  id: number;
  titulo: string;
  tipo: 'Mensual' | 'Trimestral' | 'Individual' | 'Indicadores';
  fechaGeneracion: string;
  generadoPor: string;
  estado: 'Generado' | 'Pendiente' | 'En proceso';
  descripcion: string;
  datos: { label: string; value: string }[];
};

const reportesData: Reporte[] = [
  {
    id: 1,
    titulo: 'Reporte mensual - Abril 2026',
    tipo: 'Mensual',
    fechaGeneracion: '24/04/2026',
    generadoPor: 'María Fernanda',
    estado: 'Generado',
    descripcion: 'Resumen de actividad terapéutica del mes de abril, incluyendo citas realizadas, pacientes atendidos y avances registrados.',
    datos: [
      { label: 'Citas realizadas', value: '68' },
      { label: 'Pacientes atendidos', value: '32' },
      { label: 'Cancelaciones', value: '5' },
      { label: 'Historias actualizadas', value: '28' },
      { label: 'Nuevos pacientes', value: '4' },
      { label: 'Altas otorgadas', value: '1' },
    ],
  },
  {
    id: 2,
    titulo: 'Reporte trimestral - Q1 2026',
    tipo: 'Trimestral',
    fechaGeneracion: '01/04/2026',
    generadoPor: 'María Fernanda',
    estado: 'Generado',
    descripcion: 'Análisis trimestral del rendimiento del centro, incluyendo tendencias de asistencia, progreso de pacientes y métricas clave.',
    datos: [
      { label: 'Citas totales Q1', value: '198' },
      { label: 'Tasa de asistencia', value: '91%' },
      { label: 'Pacientes con mejora', value: '85%' },
      { label: 'Satisfacción familiar', value: '4.7/5' },
      { label: 'Nuevos ingresos', value: '12' },
      { label: 'Altas terapéuticas', value: '3' },
    ],
  },
  {
    id: 3,
    titulo: 'Informe individual - Luciana Díaz',
    tipo: 'Individual',
    fechaGeneracion: '22/04/2026',
    generadoPor: 'Andrea Molinelli',
    estado: 'Generado',
    descripcion: 'Informe de progreso individual de la paciente Luciana Díaz García. Incluye avances en articulación y comprensión del lenguaje.',
    datos: [
      { label: 'Sesiones realizadas', value: '24' },
      { label: 'Asistencia', value: '95%' },
      { label: 'Objetivos cumplidos', value: '6/8' },
      { label: 'Nivel de progreso', value: 'Alto' },
      { label: 'Próxima evaluación', value: '15/06/2026' },
      { label: 'Recomendación', value: 'Continuar tratamiento' },
    ],
  },
  {
    id: 4,
    titulo: 'Indicadores de rendimiento - Abril',
    tipo: 'Indicadores',
    fechaGeneracion: '24/04/2026',
    generadoPor: 'Sistema',
    estado: 'Generado',
    descripcion: 'Dashboard de indicadores clave de rendimiento (KPIs) del centro para el seguimiento de la calidad del servicio.',
    datos: [
      { label: 'Ocupación semanal', value: '87%' },
      { label: 'Tiempo promedio sesión', value: '45 min' },
      { label: 'Puntualidad', value: '93%' },
      { label: 'Citas reprogramadas', value: '8%' },
      { label: 'Satisfacción padres', value: '4.8/5' },
      { label: 'Doctores/Especialistas activos', value: '4' },
    ],
  },
  {
    id: 5,
    titulo: 'Informe individual - Carlos Mendoza',
    tipo: 'Individual',
    fechaGeneracion: '20/04/2026',
    generadoPor: 'María Fernanda',
    estado: 'Pendiente',
    descripcion: 'Informe de progreso del paciente Carlos Mendoza Ruiz. Evaluación de avances en atención sostenida y manejo de impulsos.',
    datos: [
      { label: 'Sesiones realizadas', value: '12' },
      { label: 'Asistencia', value: '100%' },
      { label: 'Objetivos cumplidos', value: '3/6' },
      { label: 'Nivel de progreso', value: 'Moderado' },
      { label: 'Próxima evaluación', value: '01/07/2026' },
      { label: 'Recomendación', value: 'Intensificar sesiones' },
    ],
  },
  {
    id: 6,
    titulo: 'Reporte mensual - Mayo 2026',
    tipo: 'Mensual',
    fechaGeneracion: '-',
    generadoPor: 'Sistema',
    estado: 'En proceso',
    descripcion: 'Reporte mensual programado para generarse al finalizar el mes de mayo con todos los datos consolidados.',
    datos: [
      { label: 'Estado', value: 'Recopilando datos...' },
      { label: 'Días restantes', value: '6' },
      { label: 'Datos procesados', value: '75%' },
    ],
  },
];

const estadoStyles: Record<string, string> = {
  'Generado': 'bg-green-100 text-green-700',
  'Pendiente': 'bg-yellow-100 text-yellow-700',
  'En proceso': 'bg-blue-100 text-blue-700',
};

const tipoIcons: Record<string, string> = {
  'Mensual': '📊',
  'Trimestral': '📈',
  'Individual': '👤',
  'Indicadores': '🎯',
};

export default function ReportesPage() {
  const [filtroTipo, setFiltroTipo] = useState<string>('Todos');
  const [selectedReporte, setSelectedReporte] = useState<Reporte | null>(null);

  const reportesFiltrados = filtroTipo === 'Todos'
    ? reportesData
    : reportesData.filter(r => r.tipo === filtroTipo);

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Reportes</h1>
          <p className="text-sm text-gray-500 mt-1">
            Genera y consulta reportes de actividad terapéutica, progreso de pacientes, indicadores de rendimiento y estadísticas del centro.
          </p>
        </div>
        <button className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm shrink-0">
          + Generar Reporte
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total reportes', value: reportesData.length.toString(), icon: '📄', bg: 'from-green-50 to-green-100/50', textColor: 'text-green-700' },
          { label: 'Generados', value: reportesData.filter(r => r.estado === 'Generado').length.toString(), icon: '✅', bg: 'from-blue-50 to-blue-100/50', textColor: 'text-blue-700' },
          { label: 'Pendientes', value: reportesData.filter(r => r.estado === 'Pendiente').length.toString(), icon: '⏳', bg: 'from-yellow-50 to-yellow-100/50', textColor: 'text-yellow-700' },
          { label: 'En proceso', value: reportesData.filter(r => r.estado === 'En proceso').length.toString(), icon: '🔄', bg: 'from-purple-50 to-purple-100/50', textColor: 'text-purple-700' },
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
        {['Todos', 'Mensual', 'Trimestral', 'Individual', 'Indicadores'].map((e) => (
          <button
            key={e}
            onClick={() => setFiltroTipo(e)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${filtroTipo === e
              ? 'bg-green-600 text-white shadow-md'
              : 'bg-white text-gray-600 border border-gray-200 hover:border-green-300'
              }`}
          >
            {e !== 'Todos' && <span className="mr-1">{tipoIcons[e]}</span>}
            {e}
          </button>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left - Report Cards */}
        <div className="lg:col-span-2 space-y-3">
          {reportesFiltrados.map((r) => (
            <div
              key={r.id}
              onClick={() => setSelectedReporte(r)}
              className={`bg-white rounded-2xl border shadow-sm p-5 cursor-pointer transition-all duration-200 hover:shadow-md hover:border-green-200 ${selectedReporte?.id === r.id ? 'border-green-400 ring-1 ring-green-200' : 'border-gray-100'
                }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-xl shrink-0">
                    {tipoIcons[r.tipo]}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-800 text-sm">{r.titulo}</h3>
                    <p className="text-xs text-gray-400 mt-1">
                      {r.tipo} • Generado por {r.generadoPor} • {r.fechaGeneracion}
                    </p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 ${estadoStyles[r.estado]}`}>
                  {r.estado}
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-3 line-clamp-2">
                {r.descripcion}
              </p>
            </div>
          ))}
        </div>

        {/* Right - Detail Panel */}
        <div className="space-y-4">
          {selectedReporte ? (
            <>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-2xl">{tipoIcons[selectedReporte.tipo]}</span>
                  <div>
                    <h3 className="font-semibold text-gray-800">{selectedReporte.titulo}</h3>
                    <span className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedReporte.estado]}`}>
                      {selectedReporte.estado}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-gray-600 mb-5">
                  {selectedReporte.descripcion}
                </p>

                <div className="space-y-2">
                  {selectedReporte.datos.map((d, i) => (
                    <div key={i} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0">
                      <span className="text-sm text-gray-500">{d.label}</span>
                      <span className="text-sm font-bold text-gray-800">{d.value}</span>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-5">
                  <button className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors">
                    📥 Descargar PDF
                  </button>
                  <button className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors">
                    🖨️ Imprimir
                  </button>
                </div>
              </div>

              {/* Recent reports */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-gray-700 text-sm mb-3">Reportes relacionados</h3>
                <div className="space-y-2">
                  {reportesData
                    .filter(r => r.tipo === selectedReporte.tipo && r.id !== selectedReporte.id)
                    .slice(0, 3)
                    .map((r, i) => (
                      <div
                        key={i}
                        onClick={() => setSelectedReporte(r)}
                        className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
                      >
                        <span className="text-lg">{tipoIcons[r.tipo]}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-700 truncate">{r.titulo}</p>
                          <p className="text-xs text-gray-400">{r.fechaGeneracion}</p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="text-4xl mb-3">📈</div>
              <h3 className="font-semibold text-gray-700 mb-1">Selecciona un reporte</h3>
              <p className="text-sm text-gray-400">
                Haz clic en un reporte de la lista para ver sus datos detallados.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
