'use client';

import { AlergiasPacienteSection } from '@/components/historia-clinica/AlergiasPacienteSection';
import { DiagnosticoCie10Combobox } from '@/components/ui/DiagnosticoCie10Combobox';
import {
  OPCIONES_CONDICION_PACIENTE_EXPEDIENTE,
  OPCIONES_ESTADO_PACIENTE_CONSULTA,
  type EstadoPacienteBackend,
  type EvaluacionSeguimientoInput,
} from '@/lib/consultaBd';
import { calcularImcDesdePesoTalla, toNumberOrNull } from '@/lib/registroSeguimientoBd';
import {
  acotarTallaCm,
  metrosDesdeTallaCmTexto,
  mensajeValidacionTemperatura,
  mensajeValidacionTallaCm,
  sanitizarDecimalParcial,
  completarTemperaturaEnBlur,
  formatearTemperaturaAutomatica,
  sanitizarTallaCmParcial,
  tallaCmDesdeMetros,
  TEMP_MAX,
  TEMP_MIN,
  TALLA_CM_MAX,
  TALLA_CM_MIN,
} from '@/lib/signosVitales';

type Props = {
  dni: string;
  pacienteId?: string;
  value: EvaluacionSeguimientoInput;
  onChange: (patch: Partial<EvaluacionSeguimientoInput>) => void;
  /** Referencia desde la cita; no rellena el campo motivo. */
  motivoSugeridoCita?: string;
  readOnly?: boolean;
  disabled?: boolean;
};

const inputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed';

export default function RegistroInicialSeguimientoForm({
  dni,
  pacienteId = '',
  value,
  onChange,
  motivoSugeridoCita = '',
  readOnly = false,
  disabled = false,
}: Props) {
  const bloqueado = readOnly || disabled;

  const recalcularImc = (
    pesoRaw: string | number | null | undefined,
    tallaMetrosRaw: string | number | null | undefined
  ) => {
    const imc = calcularImcDesdePesoTalla(
      toNumberOrNull(pesoRaw),
      toNumberOrNull(tallaMetrosRaw)
    );
    if (imc != null) onChange({ imc: String(imc) });
  };

  const handlePeso = (raw: string) => {
    const limpio = sanitizarDecimalParcial(raw, 2);
    onChange({ peso: limpio });
    recalcularImc(limpio, value.talla);
  };

  const handleTallaCm = (raw: string) => {
    const limpio = sanitizarTallaCmParcial(raw);
    const metros = metrosDesdeTallaCmTexto(limpio);
    onChange({ talla: metros });
    recalcularImc(value.peso, metros);
  };

  const handleTallaCmBlur = () => {
    const cm = acotarTallaCm(tallaCmDesdeMetros(toNumberOrNull(value.talla)));
    if (!cm) return;
    const metros = metrosDesdeTallaCmTexto(cm);
    onChange({ talla: metros });
    recalcularImc(value.peso, metros);
  };

  const handleTemperatura = (raw: string) => {
    const prev = String(value.temperatura ?? '');
    const limpio = formatearTemperaturaAutomatica(raw, prev);
    onChange({ temperatura: limpio });
  };

  const handleTemperaturaBlur = () => {
    const t = completarTemperaturaEnBlur(String(value.temperatura ?? ''));
    onChange({ temperatura: t });
  };

  const tallaCmTexto = tallaCmDesdeMetros(toNumberOrNull(value.talla));
  const avisoTalla = mensajeValidacionTallaCm(tallaCmTexto);
  const avisoTemp = mensajeValidacionTemperatura(String(value.temperatura ?? ''));

  return (
    <fieldset disabled={bloqueado} className="space-y-8 disabled:opacity-85">
      <p className="text-sm text-gray-600">
        Registre la consulta en <strong>POST /consulta</strong> (signos vitales, motivo y estado del
        paciente en la atención). Las alergias y la condición clínica se guardan en el expediente del
        paciente.
        {dni ? (
          <>
            {' '}
            Documento: <span className="font-mono font-semibold text-gray-800">{dni}</span>
          </>
        ) : null}
      </p>

      <div className="space-y-4">
        <h4 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2">
          Acta de signos vitales
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Peso (kg)</label>
            <input
              type="text"
              inputMode="decimal"
              readOnly={readOnly}
              value={value.peso ?? ''}
              onChange={(e) => handlePeso(e.target.value)}
              placeholder="Ej. 70"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estatura (cm)</label>
            <input
              type="text"
              inputMode="numeric"
              readOnly={readOnly}
              value={tallaCmTexto}
              onChange={(e) => handleTallaCm(e.target.value)}
              onBlur={handleTallaCmBlur}
              placeholder={`${TALLA_CM_MIN}–${TALLA_CM_MAX}`}
              maxLength={3}
              className={`${inputClass}${avisoTalla ? ' border-amber-400 focus:border-amber-500 focus:ring-amber-500/20' : ''}`}
            />
            <p className="mt-1 text-[11px] text-gray-500">
              Rango válido: {TALLA_CM_MIN}–{TALLA_CM_MAX} cm (ej. 165)
            </p>
            {avisoTalla ? (
              <p className="mt-0.5 text-[11px] text-amber-800">{avisoTalla}</p>
            ) : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Temp (°C)</label>
            <input
              type="text"
              inputMode="numeric"
              readOnly={readOnly}
              value={value.temperatura ?? ''}
              onChange={(e) => handleTemperatura(e.target.value)}
              onBlur={handleTemperaturaBlur}
              placeholder="365 → 36.5"
              maxLength={5}
              className={`${inputClass}${avisoTemp ? ' border-amber-400 focus:border-amber-500 focus:ring-amber-500/20' : ''}`}
            />
            <p className="mt-1 text-[11px] text-gray-500">
              Escriba solo números; el punto se coloca automático (ej. 370 → 37.0, 356 → 35.6).
              Rango corporal: {TEMP_MIN}–{TEMP_MAX} °C.
            </p>
            {avisoTemp ? (
              <p className="mt-0.5 text-[11px] text-amber-800">{avisoTemp}</p>
            ) : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">IMC</label>
            <input
              readOnly
              value={value.imc ?? ''}
              className={inputClass}
              title="Calculado automáticamente desde peso y talla"
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2">
          Datos de la consulta
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Motivo de consulta <span className="text-red-500">*</span>
            </label>
            <input
              required
              readOnly={readOnly}
              value={value.motivoConsulta ?? ''}
              onChange={(e) => onChange({ motivoConsulta: e.target.value })}
              placeholder="Motivo de la atención, síntomas principales…"
              className={inputClass}
            />
            {motivoSugeridoCita ? (
              <p className="mt-2 text-xs text-teal-900 bg-teal-50 border border-teal-100 rounded-lg px-3 py-2">
                <span className="font-medium">Referencia de la cita:</span> {motivoSugeridoCita}
              </p>
            ) : null}
          </div>
          <div>
            <DiagnosticoCie10Combobox
              destino="consulta"
              valueCodigo={value.diagnosticoCie10 ?? ''}
              valueNombre={value.diagnosticoCie10Nombre ?? ''}
              onChange={(codigo, nombre) =>
                onChange({ diagnosticoCie10: codigo, diagnosticoCie10Nombre: nombre })
              }
              readOnly={readOnly}
              disabled={bloqueado}
              inputClassName={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="estado-paciente-consulta"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Estado del paciente
            </label>
            <select
              id="estado-paciente-consulta"
              disabled={bloqueado}
              value={(value.estadoPaciente as EstadoPacienteBackend) ?? 'TRANQUILO'}
              onChange={(e) =>
                onChange({ estadoPaciente: e.target.value as EstadoPacienteBackend })
              }
              className={inputClass}
            >
              {OPCIONES_ESTADO_PACIENTE_CONSULTA.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <AlergiasPacienteSection
        pacienteId={pacienteId}
        value={value.alergias ?? []}
        onChange={(alergias) => onChange({ alergias })}
        sinAlergias={!!value.sinAlergias}
        onSinAlergiasChange={(sinAlergias) => onChange({ sinAlergias })}
        readOnly={readOnly}
        disabled={disabled}
      />

      <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/50 p-5">
        <h4 className="text-lg font-semibold text-gray-800">Condición del paciente</h4>
        <p className="text-xs text-gray-600">
          Estado clínico del expediente (se registra al guardar, aparte del estado en la consulta).
        </p>
        <div>
          <label
            htmlFor="condicion-paciente-expediente"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Condición actual
          </label>
          <select
            id="condicion-paciente-expediente"
            disabled={bloqueado}
            value={value.condicionPaciente ?? 'Estable'}
            onChange={(e) => onChange({ condicionPaciente: e.target.value })}
            className={inputClass}
          >
            {OPCIONES_CONDICION_PACIENTE_EXPEDIENTE.map((op) => (
              <option key={op.value} value={op.value}>
                {op.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </fieldset>
  );
}
