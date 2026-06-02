'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ProgramasTerapiaRegistroLista } from '@/components/terapias/ProgramasTerapiaRegistroLista';
import type { PlanIntervencion } from '@/lib/planIntervencionSync';
import {
  EVENTO_PROGRAMAS_TERAPIA,
  leerProgramasTerapia,
  patchPlanIntervencionDesdePrograma,
  programaDisponibleEnPlanIntervencion,
  type ProgramaTerapia,
} from '@/lib/programaTerapia';
import { NAV } from '@/lib/terminologiaMoliRie';

const defaultInputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

type Props = {
  value: PlanIntervencion;
  onChange: (patch: Partial<PlanIntervencion>) => void;
  disabled?: boolean;
  inputClass?: string;
};

function Field({
  label,
  required,
  children,
  className = '',
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="mb-0.5 block text-xs font-medium text-gray-700 leading-snug">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

export default function PlanIntervencionTerapiaFields({
  value,
  onChange,
  disabled = false,
  inputClass = defaultInputClass,
}: Props) {
  const [programas, setProgramas] = useState<ProgramaTerapia[]>([]);

  useEffect(() => {
    const cargar = () => setProgramas(leerProgramasTerapia());
    cargar();
    window.addEventListener('focus', cargar);
    window.addEventListener('storage', cargar);
    window.addEventListener(EVENTO_PROGRAMAS_TERAPIA, cargar);
    return () => {
      window.removeEventListener('focus', cargar);
      window.removeEventListener('storage', cargar);
      window.removeEventListener(EVENTO_PROGRAMAS_TERAPIA, cargar);
    };
  }, []);

  const programaSeleccionado = useMemo(
    () => programas.find((p) => p.id === value.programaTerapiaId) ?? null,
    [programas, value.programaTerapiaId]
  );
  const programaIncompleto =
    programaSeleccionado != null && !programaDisponibleEnPlanIntervencion(programaSeleccionado);

  const handleSeleccionarPrograma = (prog: ProgramaTerapia) => {
    if (prog.id === value.programaTerapiaId) {
      onChange({ programaTerapiaId: '', programaTerapiaNombre: '' });
      return;
    }
    onChange(patchPlanIntervencionDesdePrograma(value, prog));
  };

  return (
    <div className="space-y-4">
      <Field label="Programa registrado" required>
        <p className="text-xs text-gray-600 mb-2">
          Elija un programa: especialidad, terapia, días y fecha/hora.
        </p>
        {programas.length === 0 ? (
          <p className="text-sm text-gray-600 rounded-xl border border-dashed border-gray-200 px-4 py-5">
            <Link
              href="/dashboard/terapias-especialidades"
              className="font-semibold text-green-700 underline"
            >
              Ir a {NAV.terapiasEspecialidades}
            </Link>{' '}
            y registre al menos un programa (especialidad, terapia y horario).
          </p>
        ) : (
          <ProgramasTerapiaRegistroLista
            modo="seleccion"
            titulo="Programas disponibles"
            programas={programas}
            selectedId={value.programaTerapiaId}
            disabled={disabled}
            onSelect={handleSeleccionarPrograma}
          />
        )}
        {programaIncompleto ? (
          <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            Este programa aún no está completo o está inactivo. Complete especialidad, terapia y
            horario en{' '}
            <Link href="/dashboard/terapias-especialidades" className="font-semibold underline">
              {NAV.terapiasEspecialidades}
            </Link>{' '}
            antes de finalizar el expediente.
          </p>
        ) : null}
      </Field>

      <Field label="Objetivos terapéuticos" className="sm:col-span-12">
        <textarea
          disabled={disabled}
          rows={3}
          value={value.objetivos}
          onChange={(e) => onChange({ objetivos: e.target.value })}
          placeholder="Objetivos del programa…"
          className={`${inputClass} min-h-[5rem]`}
        />
      </Field>
    </div>
  );
}
