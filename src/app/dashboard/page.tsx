// app/dashboard/page.tsx
'use client';

import { KpiCard, AppointmentsTable, AlertsPanel } from '@/components';
import { useAuthStore } from '@/store/useAuthStore';

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const firstName = user ? user.name : 'Usuario';

  return (
    <div className="space-y-6">

      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-green-700 to-green-600 rounded-2xl p-6 text-white shadow-lg">
        <h1 className="text-2xl font-bold">Buenos días, {firstName} 👋</h1>
        <p className="text-green-100 mt-1 text-sm">
          Tienes 5 citas programadas para hoy y 3 seguimientos pendientes.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Pacientes activos" value="42" />
        <KpiCard title="Citas hoy" value="5" />
        <KpiCard title="Historias creadas" value="128" />
        <KpiCard title="Reportes del mes" value="12" />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left - Appointments Table */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-50">
              <h3 className="font-semibold text-gray-700">Citas de hoy</h3>
            </div>
            <AppointmentsTable />
          </div>

          {/* Recent Activity */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h3 className="font-semibold text-gray-700 mb-4">Actividad reciente</h3>
            <div className="space-y-4">
              {[
                { time: 'Hace 30 min', text: 'Se actualizó la historia clínica de Luciana Díaz', icon: '📋', color: 'bg-blue-50 text-blue-600' },
                { time: 'Hace 1 hora', text: 'Nueva cita agendada con Carlos Mendoza', icon: '📅', color: 'bg-green-50 text-green-600' },
                { time: 'Hace 2 horas', text: 'Reporte mensual generado exitosamente', icon: '📈', color: 'bg-purple-50 text-purple-600' },
                { time: 'Ayer', text: 'Paciente nuevo registrado: Ana Torres', icon: '👤', color: 'bg-orange-50 text-orange-600' },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm shrink-0 ${item.color}`}>
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-700">{item.text}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{item.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right - Alerts */}
        <div className="space-y-6">
          <AlertsPanel />

          {/* Quick Stats */}
          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Resumen semanal</h3>
            <div className="space-y-3">
              {[
                { label: 'Citas completadas', value: '18/22', pct: 82, color: 'bg-green-500' },
                { label: 'Historias actualizadas', value: '12/15', pct: 80, color: 'bg-blue-500' },
                { label: 'Reportes generados', value: '3/5', pct: 60, color: 'bg-purple-500' },
              ].map((item, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">{item.label}</span>
                    <span className="text-gray-400 font-medium">{item.value}</span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.color} transition-all duration-500`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
