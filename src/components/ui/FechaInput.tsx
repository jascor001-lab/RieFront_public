'use client';

import type { InputHTMLAttributes } from 'react';
import { FECHA_ISO_MAX, FECHA_ISO_MIN, normalizarFechaIso } from '@/lib/fechaPeru';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string;
  onChange: (iso: string) => void;
};

/** Input `type="date"` con año obligatorio de 4 dígitos (`YYYY-MM-DD`). */
export function FechaInput({
  value,
  onChange,
  min = FECHA_ISO_MIN,
  max = FECHA_ISO_MAX,
  className,
  disabled,
  ...rest
}: Props) {
  const iso = normalizarFechaIso(value);

  return (
    <input
      {...rest}
      type="date"
      min={min}
      max={max}
      disabled={disabled}
      value={iso}
      onChange={(e) => onChange(normalizarFechaIso(e.target.value))}
      className={className}
    />
  );
}
