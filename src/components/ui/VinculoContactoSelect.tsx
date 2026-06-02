'use client';

import {
  VINCULOS_CONTACTO,
  etiquetaVinculo,
  normalizarVinculo,
  type VinculoContacto,
} from '@/lib/contactoApi';

type Props = {
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  selectClassName?: string;
  value: string;
  onChange: (vinculo: string) => void;
  placeholder?: string;
};

const selectBase =
  'w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-gray-50/50 focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500';

export function VinculoContactoSelect({
  label = 'Parentesco',
  required = false,
  disabled = false,
  className = '',
  selectClassName,
  value,
  onChange,
  placeholder = 'Seleccione vínculo…',
}: Props) {
  const normalizado = value.trim() ? normalizarVinculo(value) : '';

  return (
    <div className={className}>
      {label ? (
        <label className="block text-sm font-semibold text-gray-700 mb-1">
          {label}
          {required ? ' *' : ''}
        </label>
      ) : null}
      <select
        value={normalizado}
        disabled={disabled}
        className={selectClassName ?? selectBase}
        onChange={(e) => onChange(e.target.value as VinculoContacto)}
      >
        <option value="">{placeholder}</option>
        {VINCULOS_CONTACTO.map((v) => (
          <option key={v} value={v}>
            {etiquetaVinculo(v)}
          </option>
        ))}
      </select>
    </div>
  );
}
