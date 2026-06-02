'use client';

import {
  EvolucionSesionResumen,
  PlanIntervencionResumen,
} from '@/components/historia-clinica/ExpedienteDatosResumen';
import { expedienteTerapeuticoVacio } from '@/lib/expedienteTerapeutico';
import {
  resultadoPatchDesdePlan,
  type EvolucionSesion,
  type PlanIntervencion,
} from '@/lib/planIntervencionSync';
import {
  OPCION_SERVICIO_ALTA,
  esServicioDerivadoAltaAutomatico,
  patchAlCambiarTipoResultado,
} from '@/lib/servicioClinicoResultado';
import { RichTextContent, RichTextEditor } from '@/components/ui/RichTextEditor';
import {
  OPCIONES_TIPO_RESULTADO,
  etiquetaTipoResultado,
  type ResultadoSeguimientoInput,
  type TipoResultadoBackend,
} from '@/lib/resultadoBd';
import { isRichTextEmpty } from '@/lib/richText';

type Props = {
  value: ResultadoSeguimientoInput;
  onChange: (patch: Partial<ResultadoSeguimientoInput>) => void;
  consultaId?: string;
  planExpediente?: PlanIntervencion;
  evolucionSesion?: EvolucionSesion;
  readOnly?: boolean;
  disabled?: boolean;
};

const inputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed';

export default function ResultadoSeguimientoForm({
  value,
  onChange,
  consultaId = '',
  planExpediente,
  evolucionSesion,
  readOnly = false,
  disabled = false,
}: Props) {
  const bloqueado = readOnly || disabled;
  const cid = value.consultaId.trim() || consultaId.trim();
  const tipoRes = value.tipoResultado;
  const altaAutomatica = esServicioDerivadoAltaAutomatico(tipoRes);
  const plan = planExpediente ?? expedienteTerapeuticoVacio().planIntervencion;
  const evolucion = evolucionSesion ?? expedienteTerapeuticoVacio().evolucionSesion;

  return (
    <fieldset disabled={bloqueado} className="space-y-6 disabled:opacity-90">
      <p className="text-sm text-gray-600">
        Registre solo el <strong>resultado de esta atención</strong>. El plan y el seguimiento evolutivo
        se completan en el expediente (módulos 4 y 5) y se muestran aquí como referencia.
      </p>

      <div className="rounded-xl border border-green-100 bg-green-50/40 px-4 py-3">
        <p className="text-xs font-semibold text-green-900 uppercase tracking-wide mb-1">
          Consulta vinculada
        </p>
        <p className="text-sm font-mono text-green-900">
          {cid || '— Registre primero la consulta en el expediente —'}
        </p>
      </div>

      <PlanIntervencionResumen plan={plan} />
      <EvolucionSesionResumen evolucion={evolucion} titulo="5. Seguimiento evolutivo" />

      <div className="space-y-4 rounded-2xl border border-gray-100 bg-white p-4 md:p-5">
        <h4 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2">
          Resultado de la atención
        </h4>

        {readOnly ? (
          <div className="space-y-3 text-sm">
            <p>
              <span className="font-medium text-gray-800">Tipo:</span>{' '}
              {etiquetaTipoResultado(value.tipoResultado)}
            </p>
            {!isRichTextEmpty(value.diagnostico) ? (
              <div>
                <p className="font-medium text-gray-800 mb-1">Diagnóstico</p>
                <RichTextContent html={value.diagnostico} />
              </div>
            ) : null}
            {value.indicaciones.trim() ? (
              <div>
                <p className="font-medium text-gray-800 mb-1">Indicaciones</p>
                <p className="text-gray-700 whitespace-pre-wrap">{value.indicaciones}</p>
              </div>
            ) : null}
            {altaAutomatica && value.altaPacienteApto ? (
              <div>
                <p className="font-medium text-emerald-800">Alta confirmada</p>
                {value.altaComentarios.trim() ? (
                  <p className="text-gray-700 whitespace-pre-wrap mt-1">{value.altaComentarios}</p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Diagnóstico <span className="text-red-500">*</span>
              </label>
              <RichTextEditor
                value={value.diagnostico}
                onChange={(diagnostico) => onChange({ diagnostico })}
                disabled={bloqueado}
                minHeight="100px"
                placeholder="Conclusión clínica de esta sesión…"
              />
            </div>

            <div>
              <label htmlFor="tipo-resultado" className="block text-sm font-medium text-gray-700 mb-1">
                Tipo de resultado <span className="text-red-500">*</span>
              </label>
              <select
                id="tipo-resultado"
                disabled={bloqueado}
                value={value.tipoResultado}
                onChange={(e) => {
                  const tr = e.target.value as TipoResultadoBackend;
                  const patchServ = patchAlCambiarTipoResultado(tr, value.tipoServicioClinico);
                  onChange({
                    tipoResultado: tr,
                    ...patchServ,
                    ...(tr !== 'ALTA' && patchServ.tipoServicioClinico === 'TERAPIA_APOYO'
                      ? resultadoPatchDesdePlan(plan)
                      : {}),
                  });
                }}
                className={inputClass}
              >
                {OPCIONES_TIPO_RESULTADO.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
            </div>

            {altaAutomatica || value.tipoServicioClinico === 'ALTA' ? (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-4 space-y-4">
                <p className="text-sm font-semibold text-emerald-900">{OPCION_SERVICIO_ALTA.label}</p>
                <label className="inline-flex items-start gap-3 rounded-xl border border-emerald-200 bg-white/80 px-4 py-3 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={bloqueado}
                    checked={value.altaPacienteApto}
                    onChange={(e) =>
                      onChange({
                        altaPacienteApto: e.target.checked,
                        ...(e.target.checked ? {} : { altaComentarios: '' }),
                      })
                    }
                    className="mt-1 h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-sm text-gray-800 font-semibold text-emerald-900">
                    Confirmo que el paciente está apto para alta
                  </span>
                </label>
                {value.altaPacienteApto ? (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Comentarios de alta <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      disabled={bloqueado}
                      rows={4}
                      value={value.altaComentarios}
                      onChange={(e) => onChange({ altaComentarios: e.target.value })}
                      placeholder="Indicaciones al alta…"
                      className={inputClass}
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Indicaciones</label>
                <textarea
                  rows={3}
                  value={value.indicaciones}
                  onChange={(e) => onChange({ indicaciones: e.target.value })}
                  placeholder="Observaciones de esta atención (opcional)…"
                  className={inputClass}
                />
              </div>
            )}
          </>
        )}
      </div>
    </fieldset>
  );
}
