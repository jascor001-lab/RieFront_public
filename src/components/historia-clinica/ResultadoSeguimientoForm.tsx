'use client';

import { EspecialidadCombobox } from '@/components/ui/EspecialidadCombobox';
import {
  OPCIONES_TIPO_RESULTADO,
  type ResultadoSeguimientoInput,
  type TipoResultadoBackend,
} from '@/lib/resultadoBd';

type Props = {
  value: ResultadoSeguimientoInput;
  onChange: (patch: Partial<ResultadoSeguimientoInput>) => void;
  consultaId?: string;
  readOnly?: boolean;
  disabled?: boolean;
};

const inputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed';

export default function ResultadoSeguimientoForm({
  value,
  onChange,
  consultaId = '',
  readOnly = false,
  disabled = false,
}: Props) {
  const bloqueado = readOnly || disabled;
  const cid = value.consultaId.trim() || consultaId.trim();

  return (
    <fieldset disabled={bloqueado} className="space-y-8 disabled:opacity-90">
      <p className="text-sm text-gray-600">
        Registre el <strong>resultado clínico</strong> vinculado a la consulta (
        <span className="font-mono text-xs">POST /resultado</span>). Campos según el modelo{' '}
        <span className="font-mono text-xs">Resultado</span>.
      </p>

      <div className="rounded-xl border border-green-100 bg-green-50/40 px-4 py-3">
        <label className="block text-xs font-semibold text-green-900 uppercase tracking-wide mb-1">
          Consulta vinculada (consulta_id)
        </label>
        <input
          readOnly
          value={cid || '— Registre primero la consulta en el paso 1 —'}
          className={`${inputClass} font-mono text-green-900`}
        />
      </div>

      <div className="space-y-4">
        <h4 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2">
          Resultado de la atención
        </h4>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Diagnóstico <span className="text-red-500">*</span>
          </label>
          <textarea
            required
            readOnly={readOnly}
            rows={4}
            value={value.diagnostico}
            onChange={(e) => onChange({ diagnostico: e.target.value })}
            placeholder="Conclusión clínica, análisis del caso…"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="tipo-resultado"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Tipo de resultado <span className="text-red-500">*</span>
          </label>
          <select
            id="tipo-resultado"
            disabled={bloqueado}
            value={value.tipoResultado}
            onChange={(e) =>
              onChange({ tipoResultado: e.target.value as TipoResultadoBackend })
            }
            className={inputClass}
          >
            {OPCIONES_TIPO_RESULTADO.map((op) => (
              <option key={op.value} value={op.value}>
                {op.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <EspecialidadCombobox
            mode="id"
            label="Servicio derivado (opcional)"
            disabled={bloqueado}
            valueId={value.servicioDerivadoId || ''}
            onChange={(id, nombre) =>
              onChange({
                servicioDerivadoId: id,
                servicioDerivadoNombre: nombre,
              })
            }
            placeholder="Buscar especialidad o servicio de derivación…"
            inputClassName={inputClass}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Indicaciones</label>
          <textarea
            readOnly={readOnly}
            rows={4}
            value={value.indicaciones}
            onChange={(e) => onChange({ indicaciones: e.target.value })}
            placeholder="Tratamiento, medicamentos, exámenes, derivaciones…"
            className={inputClass}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-gray-100 bg-gray-50/80 p-4">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              disabled={bloqueado}
              checked={value.requiereSeguimiento}
              onChange={(e) => onChange({ requiereSeguimiento: e.target.checked })}
              className="rounded border-gray-300 text-green-600 focus:ring-green-500"
            />
            Requiere seguimiento
          </label>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Fecha siguiente revisión
            </label>
            <input
              type="date"
              disabled={bloqueado || !value.requiereSeguimiento}
              value={value.fechaSgteRevision}
              onChange={(e) => onChange({ fechaSgteRevision: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>
      </div>
    </fieldset>
  );
}
