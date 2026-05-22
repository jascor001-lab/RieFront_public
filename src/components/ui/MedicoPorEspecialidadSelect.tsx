'use client';

import { useMemo } from 'react';
import { useMedicosPorEspecialidad } from '@/hooks/useMedicosPorEspecialidad';
import { nombreMedicoCompleto } from '@/lib/medicoDisplay';

type Props = {
  especialidadNombre: string;
  value: string;
  onChange: (nombreMedico: string) => void;
  disabled?: boolean;
  required?: boolean;
  label?: string;
  className?: string;
};

export function MedicoPorEspecialidadSelect({
  especialidadNombre,
  value,
  onChange,
  disabled = false,
  required = false,
  label = 'Médico responsable',
  className = '',
}: Props) {
  const { medicosDisponibles, especialidadSeleccionada, tieneEspecialidad } =
    useMedicosPorEspecialidad(especialidadNombre);

  const selectValue = useMemo(() => {
    const texto = value.trim();
    if (!texto) return '';
    const match = medicosDisponibles.find((m) => nombreMedicoCompleto(m) === texto);
    if (match) return match.backendId ?? String(match.id);
    return texto;
  }, [value, medicosDisponibles]);

  const inputClass =
    'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

  return (
    <div className={className}>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      {!tieneEspecialidad ? (
        <p className="text-xs text-gray-500 py-2">Primero seleccione el área / especialidad.</p>
      ) : medicosDisponibles.length > 0 ? (
        <select
          required={required}
          disabled={disabled}
          value={selectValue}
          onChange={(e) => {
            const valor = e.target.value;
            const medico = medicosDisponibles.find(
              (m) => (m.backendId ?? String(m.id)) === valor || nombreMedicoCompleto(m) === valor
            );
            onChange(medico ? nombreMedicoCompleto(medico) : valor);
          }}
          className={inputClass}
        >
          <option value="">Seleccionar médico…</option>
          {value &&
          !medicosDisponibles.some((m) => nombreMedicoCompleto(m) === value.trim()) ? (
            <option value={value}>{value} (registrado)</option>
          ) : null}
          {medicosDisponibles.map((m) => (
            <option key={m.backendId ?? m.id} value={m.backendId ?? String(m.id)}>
              {nombreMedicoCompleto(m)}
              {m.cmp && m.cmp !== '—' ? ` · CMP ${m.cmp}` : ''}
            </option>
          ))}
        </select>
      ) : (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          No hay médicos activos para{' '}
          <strong>{especialidadSeleccionada?.nombre ?? especialidadNombre}</strong>. Regístrelos en el
          módulo Médicos.
        </p>
      )}
    </div>
  );
}
