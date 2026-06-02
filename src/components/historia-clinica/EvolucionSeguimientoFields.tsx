'use client';

import { FechaInput } from '@/components/ui/FechaInput';
import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';

export type EvolucionSesion = ExpedienteTerapeutico['evolucionSesion'];

const defaultInputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

type Props = {
  value: EvolucionSesion;
  onChange: (patch: Partial<EvolucionSesion>) => void;
  disabled?: boolean;
  inputClass?: string;
  /** Muestra título de módulo 5 (en resultados de sesión). */
  showModuloTitle?: boolean;
};

export default function EvolucionSeguimientoFields({
  value,
  onChange,
  disabled = false,
  inputClass = defaultInputClass,
  showModuloTitle = false,
}: Props) {
  return (
    <div className="space-y-4 rounded-2xl border border-emerald-100 bg-emerald-50/30 p-4 md:p-5">
      {showModuloTitle ? (
        <div>
          <h5 className="text-sm font-bold text-emerald-900 uppercase tracking-wide">
            5. Seguimiento evolutivo
          </h5>
          <p className="text-xs text-gray-600 mt-1">
            Registro de la sesión y programación del próximo seguimiento.
          </p>
        </div>
      ) : (
        <h5 className="text-sm font-bold text-emerald-900">Registro por sesión</h5>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Fecha de sesión <span className="text-red-500">*</span>
        </label>
        <FechaInput
          disabled={disabled}
          value={value.fecha}
          onChange={(fecha) => onChange({ fecha })}
          className={inputClass}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Actividad realizada <span className="text-red-500">*</span>
        </label>
        <textarea
          disabled={disabled}
          rows={3}
          value={value.actividadRealizada}
          onChange={(e) => onChange({ actividadRealizada: e.target.value })}
          placeholder="Ej. sesión de lenguaje, estimulación sensorial…"
          className={inputClass}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Respuesta del paciente <span className="text-red-500">*</span>
        </label>
        <textarea
          disabled={disabled}
          rows={3}
          value={value.respuestaPaciente}
          onChange={(e) => onChange({ respuestaPaciente: e.target.value })}
          className={inputClass}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Observaciones</label>
        <textarea
          disabled={disabled}
          rows={2}
          value={value.observaciones}
          onChange={(e) => onChange({ observaciones: e.target.value })}
          className={inputClass}
        />
      </div>

      <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
        <input
          type="checkbox"
          disabled={disabled}
          checked={!!value.asistioSesion}
          onChange={(e) => onChange({ asistioSesion: e.target.checked })}
          className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
        />
        Asistió a la sesión
      </label>

      <div className="rounded-xl border border-emerald-200/80 bg-white/70 p-4 space-y-3">
        <p className="text-xs font-semibold uppercase text-emerald-800 tracking-wide">
          Seguimiento programado
        </p>
        <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            disabled={disabled}
            checked={value.requiereSeguimiento}
            onChange={(e) =>
              onChange({
                requiereSeguimiento: e.target.checked,
                ...(e.target.checked ? {} : { fechaSeguimiento: '' }),
              })
            }
            className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
          />
          Requiere seguimiento
        </label>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Fecha de seguimiento {value.requiereSeguimiento ? <span className="text-red-500">*</span> : null}
          </label>
          <FechaInput
            disabled={disabled || !value.requiereSeguimiento}
            value={value.fechaSeguimiento}
            onChange={(fechaSeguimiento) => onChange({ fechaSeguimiento })}
            className={inputClass}
          />
        </div>
      </div>
    </div>
  );
}
