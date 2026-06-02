'use client';

import { formatearFechaDdMmYyyy } from '@/lib/fechaPeru';
import {
  listarHorarioDiasDetalle,
  type HorarioDiaAtencion,
} from '@/lib/planHorarioAtencion';

type Props = {
  horarioDias: HorarioDiaAtencion[];
  fechaInicio?: string;
  fechaFin?: string;
  numSesiones?: string;
  frecuenciaSemanas?: string;
  className?: string;
};

export function PlanHorarioDiasResumen({
  horarioDias,
  fechaInicio,
  fechaFin,
  numSesiones,
  frecuenciaSemanas,
  className = '',
}: Props) {
  const items = listarHorarioDiasDetalle(horarioDias ?? []);
  const rango =
    fechaInicio && fechaFin
      ? `${formatearFechaDdMmYyyy(fechaInicio)} – ${formatearFechaDdMmYyyy(fechaFin)}`
      : '';

  if (!items.length && !rango) {
    return (
      <p className={`text-xs text-gray-500 ${className}`}>
        Sin días ni horarios configurados en el programa.
      </p>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {rango ? (
        <p className="text-xs text-gray-600">
          <span className="font-medium text-gray-700">Período:</span> {rango}
          {numSesiones ? (
            <>
              {' '}
              · <span className="font-medium text-gray-700">Sesiones:</span> {numSesiones}
            </>
          ) : null}
          {frecuenciaSemanas ? (
            <>
              {' '}
              · <span className="font-medium text-gray-700">Por semana:</span>{' '}
              {frecuenciaSemanas}
            </>
          ) : null}
        </p>
      ) : null}

      {items.length > 0 ? (
        <div className="rounded-lg border border-gray-100 bg-white/80 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-gray-500 bg-gray-50/80">
                <th className="px-3 py-2 text-left font-semibold">Día</th>
                <th className="px-3 py-2 text-left font-semibold">Hora inicio</th>
                <th className="px-3 py-2 text-left font-semibold">Hora fin</th>
              </tr>
            </thead>
            <tbody>
              {items.map((d) => (
                <tr key={d.diaSemana} className="border-t border-gray-50">
                  <td className="px-3 py-2 font-medium text-gray-800">{d.label}</td>
                  <td className="px-3 py-2 text-gray-700 font-mono text-xs">
                    {d.horaInicio || '—'}
                  </td>
                  <td className="px-3 py-2 text-gray-700 font-mono text-xs">
                    {d.horaFin || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
