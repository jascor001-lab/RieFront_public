// app/(dashboard)/pacientes/[id]/historia-clinica/page.tsx

import {
  PatientProfileHeader,
  PatientInfoCard,
  ClinicalTabs,
  GeneralDataForm,
  ClinicalSummary,
  AlertsPanel,
  UpcomingAppointments,
  QuickNotes,
  QuickActions,
  AttachmentsList,
  InternalNotes,
} from '@/components';

export default function Page() {
  return (
    <div className="space-y-6">

      {/* HEADER + BREADCRUMB */}
      <div className="space-y-2">
        <p className="text-xs text-gray-400">
          Pacientes &gt; Luciana Diaz &gt; Historia Clínica
        </p>

        <PatientProfileHeader />
      </div>

      {/* INFO CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <PatientInfoCard
          label="Código historia clínica"
          value="HC-2026-0001"
        />
        <PatientInfoCard
          label="Fecha de ingreso"
          value="10/05/2026"
        />
        <PatientInfoCard
          label="Doctor/Especialista principal"
          value="Andrea Molinelli"
        />
        <PatientInfoCard
          label="Distrito"
          value="La Molina"
        />
      </div>

      {/* TABS */}
      <div className="bg-white border border-gray-100 rounded-2xl px-6">
        <ClinicalTabs />
      </div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* IZQUIERDA */}
        <div className="lg:col-span-2 space-y-6">

          {/* FORM */}
          <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">
              Datos generales del paciente
            </h3>
            <GeneralDataForm />
          </div>

          {/* NOTAS + RESUMEN */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
              <InternalNotes />
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
              <ClinicalSummary />
            </div>

          </div>

          {/* ARCHIVOS */}
          <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
            <AttachmentsList />
          </div>

        </div>

        {/* DERECHA */}
        <div className="space-y-6">

          <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
            <AlertsPanel />
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
            <UpcomingAppointments />
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
            <QuickNotes />
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
            <QuickActions />
          </div>

        </div>

      </div>
    </div>
  );
}