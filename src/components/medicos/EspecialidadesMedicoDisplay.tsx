'use client';

import { useMemo } from 'react';
import {
  resolverEspecialidadesVisuales,
  type EspecialidadItem,
} from '@/lib/especialidadApi';

type Props = {
  medico: { especialidad: string; especialidadesIds?: string[] };
  catalogo: EspecialidadItem[];
  /** Estilo compacto para celdas de tabla. */
  compact?: boolean;
  className?: string;
};

const selectClass =
  'w-full max-w-[220px] rounded-lg border border-gray-200 bg-white px-2 py-1 text-sm text-gray-700 focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500/30';

export function EspecialidadesMedicoDisplay({
  medico,
  catalogo,
  compact = false,
  className = '',
}: Props) {
  const vis = useMemo(
    () => resolverEspecialidadesVisuales(medico, catalogo),
    [medico, catalogo]
  );

  if (vis.texto === '—' || vis.nombres.length === 0) {
    return <span className={`text-gray-400 ${className}`}>—</span>;
  }

  if (!vis.multiples) {
    return (
      <span className={`text-gray-700 ${compact ? 'text-sm' : ''} ${className}`}>
        {vis.nombres[0]}
      </span>
    );
  }

  return (
    <div
      className={className}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <select
        className={selectClass}
        defaultValue={vis.nombres[0]}
        aria-label={`${vis.nombres.length} especialidades del médico`}
        title={vis.texto}
      >
        <option value="" disabled>
          {vis.nombres.length} especialidades
        </option>
        {vis.nombres.map((nombre) => (
          <option key={nombre} value={nombre}>
            {nombre}
          </option>
        ))}
      </select>
      {!compact ? (
        <p className="text-[11px] text-gray-500 mt-1">{vis.texto}</p>
      ) : null}
    </div>
  );
}
