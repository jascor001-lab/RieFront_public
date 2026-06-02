'use client';

import { useMemo } from 'react';
import { useMedicosPorTipoEspecialista } from '@/hooks/useMedicosPorTipoEspecialista';
import { nombreMedicoCompleto } from '@/lib/medicoDisplay';

type Props = {
  tipoEspecialistaId: string;
  tipoEspecialistaNombre: string;
  especialidadId?: string;
  value: string;
  onChange: (nombreMedico: string, medicoId?: string) => void;
  disabled?: boolean;
  required?: boolean;
  label?: string;
  className?: string;
};

export function MedicoPorTipoEspecialistaSelect({
  tipoEspecialistaId,
  tipoEspecialistaNombre,
  especialidadId = '',
  value,
  onChange,
  disabled = false,
  required = false,
  label = 'Terapeuta',
  className = '',
}: Props) {
  const { medicosDisponibles, tieneFiltro } = useMedicosPorTipoEspecialista(
    tipoEspecialistaId,
    tipoEspecialistaNombre,
    especialidadId
  );

  const selectValue = useMemo(() => {
    const texto = value.trim();
    if (!texto) return '';
    const match = medicosDisponibles.find((m) => nombreMedicoCompleto(m) === texto);
    if (match) return match.backendId ?? String(match.id);
    return texto;
  }, [value, medicosDisponibles]);

  const inputClass =
    'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

  const sinTipo = !tipoEspecialistaId.trim() && !tipoEspecialistaNombre.trim();

  return (
    <div className={className}>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      {sinTipo ? (
        <p className="text-xs text-gray-500 py-2">Seleccione primero el tipo de especialista.</p>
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
            onChange(
              medico ? nombreMedicoCompleto(medico) : valor,
              medico?.backendId?.trim() || undefined
            );
          }}
          className={inputClass}
        >
          <option value="">Seleccionar terapeuta…</option>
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
          {tieneFiltro ? (
            <>
              No hay terapeutas activos para{' '}
              <strong>{tipoEspecialistaNombre || 'el tipo seleccionado'}</strong>. Regístrelos en
              Terapeutas.
            </>
          ) : (
            <>No hay terapeutas activos. Agregue el equipo en Terapeutas.</>
          )}
        </p>
      )}
    </div>
  );
}
