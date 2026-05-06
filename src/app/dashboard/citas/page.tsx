// app/dashboard/citas/page.tsx
'use client';

import { useState } from 'react';

type Cita = {
  id: number;
  paciente: string;
  terapia: string;
  fecha: string;
  hora: string;
  estado: 'Confirmada' | 'Pendiente' | 'Cancelada' | 'Completada';
  terapeuta: string;
  notas: string;
};

const citasData: Cita[] = [
  { id: 1, paciente: 'Luciana Díaz García', terapia: 'Terapia de Lenguaje', fecha: '24/04/2026', hora: '08:00', estado: 'Confirmada', terapeuta: 'Andrea Molinelli', notas: 'Sesión de seguimiento semanal' },
  { id: 2, paciente: 'Carlos Mendoza Ruiz', terapia: 'Psicología Infantil', fecha: '24/04/2026', hora: '09:00', estado: 'Confirmada', terapeuta: 'María Fernanda', notas: 'Primera evaluación' },
  { id: 3, paciente: 'Ana Torres Vega', terapia: 'Terapia Ocupacional', fecha: '24/04/2026', hora: '10:00', estado: 'Pendiente', terapeuta: 'Patricia Sánchez', notas: 'Evaluación inicial de motricidad fina' },
  { id: 4, paciente: 'Diego Ramírez Luna', terapia: 'Terapia de Lenguaje', fecha: '24/04/2026', hora: '11:00', estado: 'Completada', terapeuta: 'Andrea Molinelli', notas: 'Sesión de articulación' },
  { id: 5, paciente: 'Valentina Flores Díaz', terapia: 'Psicología', fecha: '25/04/2026', hora: '08:30', estado: 'Confirmada', terapeuta: 'María Fernanda', notas: 'Seguimiento de conducta' },
  { id: 6, paciente: 'Mateo García Pérez', terapia: 'Terapia Sensorial', fecha: '25/04/2026', hora: '09:30', estado: 'Pendiente', terapeuta: 'Patricia Sánchez', notas: 'Integración sensorial' },
  { id: 7, paciente: 'Isabella López Cruz', terapia: 'Terapia de Lenguaje', fecha: '25/04/2026', hora: '10:30', estado: 'Cancelada', terapeuta: 'Andrea Molinelli', notas: 'Reprogramada por solicitud del padre' },
  { id: 8, paciente: 'Santiago Quispe Rojas', terapia: 'Psicología Infantil', fecha: '26/04/2026', hora: '08:00', estado: 'Pendiente', terapeuta: 'María Fernanda', notas: 'Evaluación de conducta adaptativa' },
];

const estadoStyles: Record<string, string> = {
  'Confirmada': 'bg-green-100 text-green-700',
  'Pendiente': 'bg-yellow-100 text-yellow-700',
  'Cancelada': 'bg-red-100 text-red-700',
  'Completada': 'bg-blue-100 text-blue-700',
};

export default function CitasPage() {
  const [filtroEstado, setFiltroEstado] = useState<string>('Todos');
  const [selectedCita, setSelectedCita] = useState<Cita | null>(null);

  const citasFiltradas = filtroEstado === 'Todos'
    ? citasData
    : citasData.filter(c => c.estado === filtroEstado);

  const estados = ['Todos', 'Confirmada', 'Pendiente', 'Completada', 'Cancelada'];

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Gestión de Citas</h1>
          <p className="text-sm text-gray-500 mt-1">
            Administra las citas de terapia de todos los pacientes. Agenda, confirma y gestiona el calendario de sesiones.
          </p>
        </div>
        <button className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm shrink-0">
          + Nueva Cita
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Citas hoy', value: '4', icon: '📅', bg: 'from-green-50 to-green-100/50', textColor: 'text-green-700' },
          { label: 'Confirmadas', value: '3', icon: '✅', bg: 'from-blue-50 to-blue-100/50', textColor: 'text-blue-700' },
          { label: 'Pendientes', value: '3', icon: '⏳', bg: 'from-yellow-50 to-yellow-100/50', textColor: 'text-yellow-700' },
          { label: 'Canceladas', value: '1', icon: '❌', bg: 'from-red-50 to-red-100/50', textColor: 'text-red-700' },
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
        {estados.map((e) => (
          <button
            key={e}
            onClick={() => setFiltroEstado(e)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
              filtroEstado === e
                ? 'bg-green-600 text-white shadow-md'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-green-300 hover:text-green-700'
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
                  <th className="p-4 text-left font-medium">Paciente</th>
                  <th className="p-4 text-left font-medium">Terapia</th>
                  <th className="p-4 text-left font-medium">Fecha</th>
                  <th className="p-4 text-left font-medium">Hora</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                  <th className="p-4 text-left font-medium">Acción</th>
                </tr>
              </thead>
              <tbody>
                {citasFiltradas.map((cita) => (
                  <tr
                    key={cita.id}
                    className={`border-t border-gray-50 hover:bg-green-50/30 transition-colors cursor-pointer ${
                      selectedCita?.id === cita.id ? 'bg-green-50/50' : ''
                    }`}
                    onClick={() => setSelectedCita(cita)}
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-xs font-bold text-green-700">
                          {cita.paciente.split(' ').map(n => n[0]).slice(0, 2).join('')}
                        </div>
                        <span className="font-medium text-gray-700">{cita.paciente}</span>
                      </div>
                    </td>
                    <td className="p-4 text-gray-600">{cita.terapia}</td>
                    <td className="p-4 text-gray-600">{cita.fecha}</td>
                    <td className="p-4 text-gray-600 font-medium">{cita.hora}</td>
                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[cita.estado]}`}>
                        {cita.estado}
                      </span>
                    </td>
                    <td className="p-4">
                      <button className="text-green-600 hover:text-green-800 text-xs font-medium hover:underline">
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right - Detail Panel */}
        <div className="space-y-4">
          {selectedCita ? (
            <>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-gray-700">Detalle de cita</h3>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedCita.estado]}`}>
                    {selectedCita.estado}
                  </span>
                </div>

                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Paciente</p>
                    <p className="text-sm font-medium text-gray-700">{selectedCita.paciente}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Fecha</p>
                      <p className="text-sm font-medium text-gray-700">{selectedCita.fecha}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Hora</p>
                      <p className="text-sm font-medium text-gray-700">{selectedCita.hora}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Terapia</p>
                    <p className="text-sm font-medium text-gray-700">{selectedCita.terapia}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Doctor/Especialista</p>
                    <p className="text-sm font-medium text-gray-700">{selectedCita.terapeuta}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Notas</p>
                    <p className="text-sm text-gray-600">{selectedCita.notas}</p>
                  </div>
                </div>

                <div className="flex gap-2 mt-5">
                  <button className="flex-1 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors">
                    Confirmar
                  </button>
                  <button className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors">
                    Editar
                  </button>
                </div>
              </div>

              {/* Calendar mini */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-gray-700 text-sm mb-3">Próximas citas del paciente</h3>
                <div className="space-y-2">
                  {[
                    { date: '25 ABR', time: '10:00', type: 'Lenguaje' },
                    { date: '28 ABR', time: '09:00', type: 'Psicología' },
                    { date: '02 MAY', time: '10:00', type: 'Lenguaje' },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 transition-colors">
                      <div className="w-10 h-10 bg-green-50 rounded-xl flex flex-col items-center justify-center text-xs">
                        <span className="font-bold text-green-700">{item.date.split(' ')[0]}</span>
                        <span className="text-green-500 text-[10px]">{item.date.split(' ')[1]}</span>
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-700">{item.type}</p>
                        <p className="text-xs text-gray-400">{item.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="text-4xl mb-3">📅</div>
              <h3 className="font-semibold text-gray-700 mb-1">Selecciona una cita</h3>
              <p className="text-sm text-gray-400">
                Haz clic en una cita de la tabla para ver sus detalles aquí.
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
