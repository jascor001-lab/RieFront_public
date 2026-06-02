'use client';

import Link from 'next/link';
import { DistritoUbicacionNino } from '@/components/historia-clinica/DistritoUbicacionNino';
import { etiquetaVinculo } from '@/lib/contactoApi';
import {
  celdasApoderadoResumen,
  celdasPacienteResumen,
  nombreCompletoDesdeResumen,
  resumenTienePaciente,
  type CeldaResumen,
  type ResumenAdmisionPaciente,
} from '@/lib/resumenAdmisionPaciente';
import type { UbicacionPaciente } from '@/lib/ubicacionPaciente';

type Props = {
  resumen: ResumenAdmisionPaciente;
  ubicacion: UbicacionPaciente;
  className?: string;
};

function BloqueSoloLectura({ titulo, celdas }: { titulo: string; celdas: CeldaResumen[] }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-gray-50/80 overflow-hidden">
      <div className="border-b border-gray-200 bg-white/90 px-4 py-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wide text-gray-700">{titulo}</h4>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3 p-4">
        {celdas.map(({ etiqueta, valor }) => (
          <div key={etiqueta} className="min-w-0">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              {etiqueta}
            </dt>
            <dd className="mt-0.5 text-sm font-medium text-gray-900 break-words">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Resumen bloqueado de paciente y apoderado (admisión en Pacientes). */
export function ResumenAdmisionPacientePanel({ resumen, ubicacion, className = '' }: Props) {
  const tienePaciente = resumenTienePaciente(resumen);
  const nombre = nombreCompletoDesdeResumen(resumen);

  if (!tienePaciente) {
    return (
      <div
        className={`rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 ${className}`}
      >
        Registre primero al paciente en{' '}
        <Link href="/dashboard/pacientes?nuevo=1" className="font-semibold text-green-700 hover:underline">
          Pacientes → Datos del paciente (Admisión)
        </Link>
        . Los datos aparecerán aquí en solo lectura.
      </div>
    );
  }

  const celdasApo = celdasApoderadoResumen(resumen).map((c) =>
    c.etiqueta === 'Parentesco'
      ? { ...c, valor: etiquetaVinculo(resumen.apoderadoParentesco) || c.valor }
      : c
  );

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Ficha de admisión (solo lectura)
          </p>
          <p className="text-sm text-slate-700 mt-0.5">
            Paciente: <strong>{nombre || '—'}</strong>
          </p>
        </div>
        <Link
          href="/dashboard/pacientes"
          className="text-xs font-semibold text-green-700 hover:text-green-900 hover:underline shrink-0"
        >
          Editar en Pacientes →
        </Link>
      </div>

      <BloqueSoloLectura titulo="Datos del paciente" celdas={celdasPacienteResumen(resumen)} />

      <BloqueSoloLectura titulo="Datos del apoderado" celdas={celdasApo} />

      <DistritoUbicacionNino ubicacion={ubicacion} disabled />
    </div>
  );
}
