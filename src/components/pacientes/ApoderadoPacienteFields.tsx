'use client';

import { ApoderadoCombobox, type ApoderadoContactoMeta } from '@/components/ui/ApoderadoCombobox';
import { VinculoContactoSelect } from '@/components/ui/VinculoContactoSelect';

type Props = {
  disabled?: boolean;
  apoderadoNombre: string;
  apoderadoParentesco: string;
  celularEmergencia: string;
  onChange: (patch: {
    apoderadoNombre?: string;
    apoderadoParentesco?: string;
    celularEmergencia?: string;
  }) => void;
  onContactoMetaChange?: (meta: ApoderadoContactoMeta) => void;
};

export function ApoderadoPacienteFields({
  disabled = false,
  apoderadoNombre,
  apoderadoParentesco,
  celularEmergencia,
  onChange,
  onContactoMetaChange,
}: Props) {
  return (
    <div className="space-y-4 rounded-xl border border-gray-100 bg-gray-50/40 p-4">
      <div>
        <h4 className="text-sm font-bold text-gray-800">Datos del apoderado</h4>
        <p className="text-xs text-gray-500 mt-0.5">
          Elija del sistema o escriba uno nuevo; el parentesco se elige en el combo de al lado.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ApoderadoCombobox
          disabled={disabled}
          nombre={apoderadoNombre}
          parentesco={apoderadoParentesco}
          onNombreChange={(nombre) => onChange({ apoderadoNombre: nombre })}
          onParentescoChange={(parentesco) => onChange({ apoderadoParentesco: parentesco })}
          onApoderadoSeleccionado={(item) => {
            onChange({
              apoderadoNombre: item.nombre,
              apoderadoParentesco: item.vinculo ?? item.parentesco,
              ...(item.celular ? { celularEmergencia: item.celular } : {}),
            });
          }}
          onContactoMetaChange={onContactoMetaChange}
        />
        <VinculoContactoSelect
          disabled={disabled}
          value={apoderadoParentesco}
          onChange={(apoderadoParentesco) => onChange({ apoderadoParentesco })}
        />
      </div>
      <label className="block space-y-1 max-w-md">
        Celular de emergencia *
        <input
          type="tel"
          required
          disabled={disabled}
          value={celularEmergencia}
          onChange={(e) => onChange({ celularEmergencia: e.target.value })}
          placeholder="Ej. 999 888 777"
          className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm disabled:bg-gray-100"
        />
      </label>
    </div>
  );
}
