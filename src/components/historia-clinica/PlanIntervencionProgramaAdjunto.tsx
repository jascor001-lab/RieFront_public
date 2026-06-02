'use client';

import { useState } from 'react';
import { etiquetaEstadoProgramaTerapia } from '@/lib/catalogoProgramaTerapia';
import { etiquetaModalidadSesion } from '@/lib/catalogoTablasMaestras';
import { PlanHorarioDiasResumen } from '@/components/historia-clinica/PlanHorarioDiasResumen';
import type { PlanIntervencion } from '@/lib/planIntervencionSync';

type SubtabKey = 'especialidad' | 'terapia' | 'horario';

const TABS: { key: SubtabKey; label: string }[] = [
  { key: 'especialidad', label: 'Especialidad' },
  { key: 'terapia', label: 'Terapia' },
  { key: 'horario', label: 'Horario' },
];

function Linea({ label, value }: { label: string; value?: string }) {
  const v = String(value ?? '').trim();
  if (!v) return null;
  return (
    <p className="text-sm text-gray-700">
      <span className="font-medium text-gray-800">{label}:</span> {v}
    </p>
  );
}

type Props = {
  plan: PlanIntervencion;
  tituloPrograma?: string;
};

export function PlanIntervencionProgramaAdjunto({ plan, tituloPrograma }: Props) {
  const [subtab, setSubtab] = useState<SubtabKey>('especialidad');

  const modalidad = etiquetaModalidadSesion(plan.modalidad) || plan.modalidad;

  return (
    <div className="rounded-xl border border-teal-100 bg-teal-50/25 overflow-hidden">
      <div className="border-b border-teal-100/80 bg-white/60 px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">
          Programa adjunto
          {tituloPrograma ? `: ${tituloPrograma}` : ''}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 p-2 bg-white/40 border-b border-teal-100/60">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSubtab(t.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              subtab === t.key
                ? 'bg-green-600 text-white'
                : 'text-gray-600 hover:bg-green-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="px-4 py-3 space-y-1.5 min-h-[5rem]">
        {subtab === 'especialidad' ? (
          <>
            <Linea label="Especialidad" value={plan.especialidadNombre} />
            {!plan.especialidadNombre && !plan.especialidadId ? (
              <p className="text-xs text-gray-500">Sin especialidad en el programa.</p>
            ) : null}
          </>
        ) : null}

        {subtab === 'terapia' ? (
          <>
            <Linea label="Terapia específica" value={plan.terapiaEspecificaNombre} />
            <Linea label="Modalidad" value={modalidad} />
            <Linea label="Estado" value={etiquetaEstadoProgramaTerapia(plan.estadoPrograma)} />
            <Linea label="Terapeuta" value={plan.terapeutaNombre} />
          </>
        ) : null}

        {subtab === 'horario' ? (
          <PlanHorarioDiasResumen
            horarioDias={plan.horarioDias ?? []}
            fechaInicio={plan.fechaInicio}
            fechaFin={plan.fechaFin}
            numSesiones={plan.numSesiones}
            frecuenciaSemanas={plan.frecuenciaSemanas}
          />
        ) : null}
      </div>
    </div>
  );
}
