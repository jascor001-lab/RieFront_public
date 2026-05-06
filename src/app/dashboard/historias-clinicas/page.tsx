// app/dashboard/historias-clinicas/page.tsx
'use client';

import { useState } from 'react';

import Link from 'next/link';
import { useHistoriasStore, HistoriaClinica } from '@/store/useHistoriasStore';

const estadoStyles: Record<string, string> = {
  Activa: 'bg-green-100 text-green-700',
  Cerrada: 'bg-gray-100 text-gray-600',
  'En revisión': 'bg-yellow-100 text-yellow-700',
};

function parseFechaIngresoMs(dateStr: string): number {
  if (!dateStr || typeof dateStr !== 'string') return 0;
  const parts = dateStr.trim().split('/');
  if (parts.length === 3) {
    const [day, month, year] = parts;
    const t = new Date(`${year}-${month}-${day}`).getTime();
    return Number.isFinite(t) ? t : 0;
  }
  const iso = Date.parse(dateStr);
  return Number.isFinite(iso) ? iso : 0;
}

function inicialesPaciente(nombre: string): string {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0] ?? '?';
  const b = parts[1]?.[0] ?? '';
  return `${a}${b}`.toUpperCase();
}

export default function HistoriasClinicasPage() {
  const historiasDataStore = useHistoriasStore((state) => state.historias);
  
  // Obtiene los últimos 6 registros agregados (por fecha de creación descendente)
  const historiasData = [...historiasDataStore]
    .sort((a, b) => parseFechaIngresoMs(b.fechaIngreso) - parseFechaIngresoMs(a.fechaIngreso))
    .slice(0, 6);
  const [filtroEstado, setFiltroEstado] = useState<string>('Todas');
  const [selectedHistoria, setSelectedHistoria] = useState<HistoriaClinica | null>(null);
  const [tabActiva, setTabActiva] = useState('motivo');

  const historiasFiltradas = filtroEstado === 'Todas'
    ? historiasData
    : historiasData.filter(h => h.estado === filtroEstado);

  const tabs = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'motivo', label: 'Motivo' },
    { key: 'antecedentes', label: 'Antecedentes' },
    { key: 'diagnostico', label: 'Diagnóstico' },
    { key: 'plan', label: 'Plan' },
    { key: 'evolucion', label: 'Evolución' },
  ];

  const getTabContent = (h: HistoriaClinica) => {
    switch (tabActiva) {
      case 'resumen':
        return h.resumenClinico || `Dx: ${h.diagnostico}. Dr(a): ${h.terapeuta}. Estado: ${h.estado}.`;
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
            La historia clínica es el documento legal y confidencial que registra toda la información médicadel paciente.
            Incluye datos personales, motivo de consulta, antecedentes, evaluaciones, diagnósticos, plan de tratamiento y evolución.
          </p>
        </div>
        <Link 
          href="/dashboard/historias-clinicas/nueva" 
          className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm shrink-0"
        >
          + Nueva Historia
        </Link>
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
                  <th className="p-4 text-left font-medium">Doctor/Especialista</th>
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
                          {inicialesPaciente(h.paciente)}
                        </div>
                        <span className="font-medium text-gray-700">{h.paciente}</span>
                      </div>
                    </td>
                    <td className="p-4 text-gray-600 max-w-[150px] truncate">{h.diagnostico}</td>
                    <td className="p-4 text-gray-600">{h.terapeuta}</td>
                    <td className="p-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[h.estado] ?? 'bg-gray-100 text-gray-600'}`}
                      >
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
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedHistoria.estado] ?? 'bg-gray-100 text-gray-600'}`}
                  >
                    {selectedHistoria.estado}
                  </span>
                </div>

                <h3 className="font-semibold text-gray-800 text-lg">{selectedHistoria.paciente}</h3>
                <p className="text-sm text-gray-500 mt-1">{selectedHistoria.edad} años • {selectedHistoria.tipoDocumento || 'DNI'}: {selectedHistoria.dni}</p>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  {[
                    { label: 'Ingreso', value: selectedHistoria.fechaIngreso },
                    { label: 'Doctor/Especialista', value: selectedHistoria.terapeuta },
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
                <Link 
                  href={`/dashboard/historias-clinicas/editar/${selectedHistoria.id}`}
                  className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors text-center"
                >
                  Editar
                </Link>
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
