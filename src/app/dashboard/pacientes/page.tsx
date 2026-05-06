// app/dashboard/pacientes/page.tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

type Paciente = {
  id: number;
  nombres: string;
  apellidos: string;
  edad: number;
  dni: string;
  fechaNacimiento: string;
  telefono: string;
  email: string;
  distrito: string;
  diagnostico: string;
  terapeuta: string;
  estado: 'Activo' | 'Inactivo' | 'Alta';
  ultimaCita: string;
  proximaCita: string;
  sesiones: number;
};

const pacientesData: Paciente[] = [
  { id: 1, nombres: 'Luciana', apellidos: 'Díaz García', edad: 8, dni: '65325466', fechaNacimiento: '12/04/2018', telefono: '999-888-777', email: 'madre.luciana@email.com', distrito: 'La Molina', diagnostico: 'Trastorno del lenguaje', terapeuta: 'Andrea Molinelli', estado: 'Activo', ultimaCita: '22/04/2026', proximaCita: '25/04/2026', sesiones: 24 },
  { id: 2, nombres: 'Carlos', apellidos: 'Mendoza Ruiz', edad: 6, dni: '71234567', fechaNacimiento: '08/11/2019', telefono: '987-654-321', email: 'padre.carlos@email.com', distrito: 'Miraflores', diagnostico: 'TDAH', terapeuta: 'María Fernanda', estado: 'Activo', ultimaCita: '23/04/2026', proximaCita: '26/04/2026', sesiones: 12 },
  { id: 3, nombres: 'Ana', apellidos: 'Torres Vega', edad: 5, dni: '72345678', fechaNacimiento: '15/03/2021', telefono: '956-789-012', email: 'madre.ana@email.com', distrito: 'San Borja', diagnostico: 'Trastorno del procesamiento sensorial', terapeuta: 'Patricia Sánchez', estado: 'Activo', ultimaCita: '20/04/2026', proximaCita: '24/04/2026', sesiones: 8 },
  { id: 4, nombres: 'Diego', apellidos: 'Ramírez Luna', edad: 10, dni: '60123456', fechaNacimiento: '22/07/2015', telefono: '944-555-666', email: 'padre.diego@email.com', distrito: 'Surco', diagnostico: 'Dislexia', terapeuta: 'Andrea Molinelli', estado: 'Activo', ultimaCita: '24/04/2026', proximaCita: '28/04/2026', sesiones: 36 },
  { id: 5, nombres: 'Valentina', apellidos: 'Flores Díaz', edad: 7, dni: '70987654', fechaNacimiento: '30/01/2019', telefono: '933-444-555', email: 'madre.valentina@email.com', distrito: 'San Isidro', diagnostico: 'Ansiedad infantil', terapeuta: 'María Fernanda', estado: 'Activo', ultimaCita: '21/04/2026', proximaCita: '25/04/2026', sesiones: 16 },
  { id: 6, nombres: 'Mateo', apellidos: 'García Pérez', edad: 4, dni: '73456789', fechaNacimiento: '10/09/2021', telefono: '955-222-333', email: 'madre.mateo@email.com', distrito: 'Jesús María', diagnostico: 'Retraso del desarrollo motor', terapeuta: 'Patricia Sánchez', estado: 'Inactivo', ultimaCita: '10/03/2026', proximaCita: '-', sesiones: 6 },
  { id: 7, nombres: 'Isabella', apellidos: 'López Cruz', edad: 9, dni: '64567890', fechaNacimiento: '05/06/2016', telefono: '966-111-222', email: 'madre.isabella@email.com', distrito: 'La Molina', diagnostico: 'Trastorno de articulación', terapeuta: 'Andrea Molinelli', estado: 'Alta', ultimaCita: '01/03/2026', proximaCita: '-', sesiones: 42 },
  { id: 8, nombres: 'Santiago', apellidos: 'Quispe Rojas', edad: 3, dni: '74567890', fechaNacimiento: '18/12/2022', telefono: '977-888-999', email: 'padre.santiago@email.com', distrito: 'Pueblo Libre', diagnostico: 'Retraso en el habla', terapeuta: 'Andrea Molinelli', estado: 'Activo', ultimaCita: '23/04/2026', proximaCita: '27/04/2026', sesiones: 4 },
];

const estadoStyles: Record<string, string> = {
  'Activo': 'bg-green-100 text-green-700',
  'Inactivo': 'bg-gray-100 text-gray-600',
  'Alta': 'bg-blue-100 text-blue-700',
};

export default function PacientesPage() {
  const [buscar, setBuscar] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('Todos');
  const [selectedPaciente, setSelectedPaciente] = useState<Paciente | null>(null);

  const pacientesFiltrados = useMemo(() => {
    const filtrados = pacientesData.filter(p => {
      const matchBuscar = `${p.nombres} ${p.apellidos} ${p.dni}`.toLowerCase().includes(buscar.toLowerCase());
      const matchEstado = filtroEstado === 'Todos' || p.estado === filtroEstado;
      return matchBuscar && matchEstado;
    });

    // Mostrar solo los ultimos 6 pacientes registrados (ids mas altos).
    return [...filtrados].sort((a, b) => b.id - a.id).slice(0, 6);
  }, [buscar, filtroEstado]);

  useEffect(() => {
    if (selectedPaciente && !pacientesFiltrados.some((p) => p.id === selectedPaciente.id)) {
      setSelectedPaciente(null);
    }
  }, [pacientesFiltrados, selectedPaciente]);

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Pacientes</h1>
          <p className="text-sm text-gray-500 mt-1">
            Registro y gestión de pacientes. Consulta su información personal, historial de sesiones y datos clínicos.
          </p>
        </div>
        <button className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm shrink-0">
          + Nuevo Paciente
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total pacientes', value: pacientesData.length.toString(), icon: '👥', bg: 'from-green-50 to-green-100/50', textColor: 'text-green-700' },
          { label: 'Activos', value: pacientesData.filter(p => p.estado === 'Activo').length.toString(), icon: '✅', bg: 'from-blue-50 to-blue-100/50', textColor: 'text-blue-700' },
          { label: 'Inactivos', value: pacientesData.filter(p => p.estado === 'Inactivo').length.toString(), icon: '⏸️', bg: 'from-yellow-50 to-yellow-100/50', textColor: 'text-yellow-700' },
          { label: 'Dados de alta', value: pacientesData.filter(p => p.estado === 'Alta').length.toString(), icon: '🎓', bg: 'from-purple-50 to-purple-100/50', textColor: 'text-purple-700' },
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

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 flex-1">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Buscar por nombre o DNI..."
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            className="flex-1 text-sm outline-none bg-transparent"
          />
        </div>
        <div className="flex items-center gap-2">
          {['Todos', 'Activo', 'Inactivo', 'Alta'].map((e) => (
            <button
              key={e}
              onClick={() => setFiltroEstado(e)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                filtroEstado === e
                  ? 'bg-green-600 text-white shadow-md'
                  : 'bg-white text-gray-600 border border-gray-200 hover:border-green-300'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left - Patient List */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80">
                <tr className="text-gray-500 text-xs uppercase tracking-wider">
                  <th className="p-4 text-left font-medium">Paciente</th>
                  <th className="p-4 text-left font-medium">Edad</th>
                  <th className="p-4 text-left font-medium">Diagnóstico</th>
                  <th className="p-4 text-left font-medium">Doctor/Especialista</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                  <th className="p-4 text-left font-medium">Sesiones</th>
                </tr>
              </thead>
              <tbody>
                {pacientesFiltrados.map((p) => (
                  <tr
                    key={p.id}
                    className={`border-t border-gray-50 hover:bg-green-50/30 transition-colors cursor-pointer ${
                      selectedPaciente?.id === p.id ? 'bg-green-50/50' : ''
                    }`}
                    onClick={() => setSelectedPaciente(p)}
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                          {p.nombres[0]}{p.apellidos[0]}
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">{p.nombres} {p.apellidos}</p>
                          <p className="text-xs text-gray-400">DNI: {p.dni}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-gray-600">{p.edad} años</td>
                    <td className="p-4 text-gray-600 max-w-[150px] truncate">{p.diagnostico}</td>
                    <td className="p-4 text-gray-600">{p.terapeuta}</td>
                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[p.estado]}`}>
                        {p.estado}
                      </span>
                    </td>
                    <td className="p-4 text-gray-600 font-medium">{p.sesiones}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right - Detail Panel */}
        <div className="space-y-4">
          {selectedPaciente ? (
            <>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <div className="text-center mb-5">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-xl font-bold text-white mx-auto shadow-lg">
                    {selectedPaciente.nombres[0]}{selectedPaciente.apellidos[0]}
                  </div>
                  <h3 className="font-semibold text-gray-800 mt-3">{selectedPaciente.nombres} {selectedPaciente.apellidos}</h3>
                  <span className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedPaciente.estado]}`}>
                    {selectedPaciente.estado}
                  </span>
                </div>

                <div className="space-y-3">
                  {[
                    { label: 'DNI', value: selectedPaciente.dni },
                    { label: 'Fecha de nacimiento', value: selectedPaciente.fechaNacimiento },
                    { label: 'Edad', value: `${selectedPaciente.edad} años` },
                    { label: 'Teléfono', value: selectedPaciente.telefono },
                    { label: 'Distrito', value: selectedPaciente.distrito },
                    { label: 'Diagnóstico', value: selectedPaciente.diagnostico },
                    { label: 'Doctor/Especialista', value: selectedPaciente.terapeuta },
                    { label: 'Total sesiones', value: selectedPaciente.sesiones.toString() },
                  ].map((item, i) => (
                    <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0">
                      <span className="text-xs text-gray-400">{item.label}</span>
                      <span className="text-sm font-medium text-gray-700">{item.value}</span>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-5">
                  <Link href={`/dashboard/pacientes/${selectedPaciente.id}/historia-clinica`} className="flex-1 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors text-center">
                    Ver historial
                  </Link>
                  <Link href={`/dashboard/historias-clinicas/editar/${selectedPaciente.id}`} className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors text-center">
                    Editar
                  </Link>
                </div>
              </div>

              {/* Last appointments */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-gray-700 text-sm mb-3">Últimas citas</h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm p-2 rounded-lg bg-gray-50">
                    <span className="text-gray-600">Última cita</span>
                    <span className="font-medium text-gray-700">{selectedPaciente.ultimaCita}</span>
                  </div>
                  <div className="flex justify-between text-sm p-2 rounded-lg bg-green-50">
                    <span className="text-gray-600">Próxima cita</span>
                    <span className="font-medium text-green-700">{selectedPaciente.proximaCita}</span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="text-4xl mb-3">👤</div>
              <h3 className="font-semibold text-gray-700 mb-1">Selecciona un paciente</h3>
              <p className="text-sm text-gray-400">
                Haz clic en un paciente de la tabla para ver su información detallada.
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
