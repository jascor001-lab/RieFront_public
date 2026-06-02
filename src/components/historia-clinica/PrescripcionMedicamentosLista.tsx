'use client';

import { MedicamentoCombobox } from '@/components/ui/MedicamentoCombobox';
import {
  OPCIONES_VIA_MEDICAMENTO,
  type ViaMedicamento,
} from '@/lib/medicamentoPrescripcion';
import {
  nuevaLineaMedicamento,
  type PrescripcionMedicamentoLinea,
} from '@/lib/servicioClinicoResultado';
import { FechaInput } from '@/components/ui/FechaInput';
import { obtenerFechaPeruHoy } from '@/lib/fechaPeru';

type Props = {
  value: PrescripcionMedicamentoLinea[];
  onChange: (lista: PrescripcionMedicamentoLinea[]) => void;
  readOnly?: boolean;
  disabled?: boolean;
  inputClassName?: string;
};

const defaultInputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

export function PrescripcionMedicamentosLista({
  value,
  onChange,
  readOnly = false,
  disabled = false,
  inputClassName = defaultInputClass,
}: Props) {
  const bloqueado = readOnly || disabled;

  const actualizarLinea = (lineaId: string, patch: Partial<PrescripcionMedicamentoLinea>) => {
    onChange(value.map((l) => (l.lineaId === lineaId ? { ...l, ...patch } : l)));
  };

  const eliminarLinea = (lineaId: string) => {
    onChange(value.filter((l) => l.lineaId !== lineaId));
  };

  const agregarLinea = () => {
    onChange([...value, nuevaLineaMedicamento()]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-gray-600">
          Puede agregar varios medicamentos. Cada uno se registra en{' '}
          <span className="font-mono">POST /medicamento/paciente</span> al guardar.
        </p>
        {!bloqueado ? (
          <button
            type="button"
            onClick={agregarLinea}
            className="shrink-0 rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"
          >
            + Agregar medicamento
          </button>
        ) : null}
      </div>

      {value.length === 0 ? (
        <p className="text-sm text-gray-500 italic rounded-xl border border-dashed border-blue-200 bg-white/60 px-4 py-3">
          Pulse <strong>Agregar medicamento</strong> para prescribir el tratamiento.
        </p>
      ) : null}

      {value.map((linea, index) => (
        <div
          key={linea.lineaId}
          className="rounded-xl border border-blue-100 bg-white/80 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-blue-800">
              Medicamento {index + 1}
            </span>
            {!bloqueado && value.length > 1 ? (
              <button
                type="button"
                onClick={() => eliminarLinea(linea.lineaId)}
                className="text-xs font-medium text-red-600 hover:text-red-800"
              >
                Quitar
              </button>
            ) : null}
          </div>

          <MedicamentoCombobox
            label="Medicamento"
            disabled={bloqueado}
            valueId={linea.medicamentoId}
            onChange={(id, nombre) => {
              const patch: Partial<PrescripcionMedicamentoLinea> = {
                medicamentoId: id,
                medicamentoNombre: nombre,
              };
              if (id && !linea.medicamentoFechaInicio) {
                patch.medicamentoFechaInicio = obtenerFechaPeruHoy();
              }
              if (!id) {
                patch.medicamentoDosis = '';
                patch.medicamentoFrecuenciaHoras = '';
                patch.medicamentoVia = 'ORAL';
                patch.medicamentoFechaInicio = '';
                patch.medicamentoFechaFin = '';
                patch.medicamentoObservaciones = '';
              }
              actualizarLinea(linea.lineaId, patch);
            }}
            placeholder="Buscar en el catálogo…"
            inputClassName={inputClassName}
          />

          {linea.medicamentoId ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Dosis <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  readOnly={readOnly}
                  disabled={bloqueado}
                  value={linea.medicamentoDosis}
                  onChange={(e) =>
                    actualizarLinea(linea.lineaId, { medicamentoDosis: e.target.value })
                  }
                  placeholder="Ej. 500 mg, 1 tableta"
                  className={inputClassName}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Frecuencia (horas)
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">Cada</span>
                  <input
                    type="number"
                    min={1}
                    max={72}
                    readOnly={readOnly}
                    disabled={bloqueado}
                    value={linea.medicamentoFrecuenciaHoras}
                    onChange={(e) =>
                      actualizarLinea(linea.lineaId, {
                        medicamentoFrecuenciaHoras: e.target.value,
                      })
                    }
                    className={`${inputClassName} max-w-[5rem]`}
                  />
                  <span className="text-sm text-gray-500">h</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Duración (días)
                </label>
                <input
                  type="number"
                  min={1}
                  readOnly={readOnly}
                  disabled={bloqueado}
                  value={linea.medicamentoDuracionDias}
                  onChange={(e) =>
                    actualizarLinea(linea.lineaId, { medicamentoDuracionDias: e.target.value })
                  }
                  placeholder="Ej. 7"
                  className={inputClassName}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad</label>
                <input
                  type="number"
                  min={1}
                  readOnly={readOnly}
                  disabled={bloqueado}
                  value={linea.medicamentoCantidad}
                  onChange={(e) =>
                    actualizarLinea(linea.lineaId, { medicamentoCantidad: e.target.value })
                  }
                  placeholder="Ej. 30"
                  className={inputClassName}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Vía <span className="text-red-500">*</span>
                </label>
                <select
                  disabled={bloqueado}
                  value={linea.medicamentoVia || 'ORAL'}
                  onChange={(e) =>
                    actualizarLinea(linea.lineaId, {
                      medicamentoVia: e.target.value as ViaMedicamento,
                    })
                  }
                  className={inputClassName}
                >
                  {OPCIONES_VIA_MEDICAMENTO.map((op) => (
                    <option key={op.value} value={op.value}>
                      {op.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fecha inicio
                </label>
                <FechaInput
                  readOnly={readOnly}
                  disabled={bloqueado}
                  value={linea.medicamentoFechaInicio}
                  onChange={(medicamentoFechaInicio) =>
                    actualizarLinea(linea.lineaId, { medicamentoFechaInicio })
                  }
                  className={inputClassName}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fecha fin</label>
                <FechaInput
                  readOnly={readOnly}
                  disabled={bloqueado}
                  value={linea.medicamentoFechaFin}
                  min={linea.medicamentoFechaInicio || undefined}
                  onChange={(medicamentoFechaFin) =>
                    actualizarLinea(linea.lineaId, { medicamentoFechaFin })
                  }
                  className={inputClassName}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Observaciones
                </label>
                <textarea
                  readOnly={readOnly}
                  disabled={bloqueado}
                  rows={2}
                  value={linea.medicamentoObservaciones}
                  onChange={(e) =>
                    actualizarLinea(linea.lineaId, {
                      medicamentoObservaciones: e.target.value,
                    })
                  }
                  className={inputClassName}
                />
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
