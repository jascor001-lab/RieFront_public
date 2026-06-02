'use client';

import { useMemo } from 'react';
import { FechaInput } from '@/components/ui/FechaInput';
import { formatearFechaDdMmYyyy } from '@/lib/fechaPeru';
import {
  DIAS_SEMANA_ATENCION,
  actualizarHorarioDia,
  alternarDiaAtencion,
  contarDiasActivos,
  diaSemanaActivo,
  diaSemanaDesdeFechaIso,
  etiquetaCortaFechaIso,
  etiquetaDiasTerapiaSeleccionados,
  fechasAtencionEnRango,
  horasCompartidasDesdeHorarioDias,
  legacyHorasDesdeHorarioDias,
  listarHorarioDiasDetalle,
  obtenerHorarioDia,
  sincronizarHorarioUnico,
  totalSesionesPrograma,
  type HorarioDiaAtencion,
} from '@/lib/planHorarioAtencion';

const inputCompact =
  'w-full text-sm rounded-lg border border-gray-200 py-2 px-3 bg-white focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100';

type Props = {
  fechaInicio: string;
  fechaFin: string;
  frecuenciaSemanas: string;
  horarioDias: HorarioDiaAtencion[];
  horaInicio?: string;
  horaFin?: string;
  disabled?: boolean;
  onChange: (patch: {
    fechaInicio?: string;
    fechaFin?: string;
    frecuenciaSemanas?: string;
    horarioDias?: HorarioDiaAtencion[];
    horaInicio?: string;
    horaFin?: string;
    numSesiones?: string;
  }) => void;
};

export function PlanHorarioAtencionEditor({
  fechaInicio,
  fechaFin,
  frecuenciaSemanas,
  horarioDias,
  horaInicio: horaInicioProp = '',
  horaFin: horaFinProp = '',
  disabled = false,
  onChange,
}: Props) {
  const diasDetalle = listarHorarioDiasDetalle(horarioDias);
  const sesionesPorSemana = contarDiasActivos(horarioDias);
  const plantillaHoras = horasCompartidasDesdeHorarioDias(horarioDias, {
    horaInicio: horaInicioProp || legacyHorasDesdeHorarioDias(horarioDias).horaInicio,
    horaFin: horaFinProp || legacyHorasDesdeHorarioDias(horarioDias).horaFin,
  });

  const fechasSesion = useMemo(
    () => fechasAtencionEnRango(fechaInicio, fechaFin, horarioDias),
    [fechaInicio, fechaFin, horarioDias]
  );

  const totalSesionesProgramaCount = fechasSesion.length;
  const diasTerapiaLabel = etiquetaDiasTerapiaSeleccionados(horarioDias);
  const rangoProgramaLabel =
    fechaInicio && fechaFin
      ? `Del ${formatearFechaDdMmYyyy(fechaInicio)} al ${formatearFechaDdMmYyyy(fechaFin)}`
      : '';

  const totalSesiones = (dias: HorarioDiaAtencion[], fi = fechaInicio, ff = fechaFin) =>
    totalSesionesPrograma(fi, ff, dias);

  const emitir = (next: HorarioDiaAtencion[]) => {
    const legacy = legacyHorasDesdeHorarioDias(next);
    const activos = contarDiasActivos(next);
    const total = totalSesiones(next);
    onChange({
      horarioDias: next,
      horaInicio: legacy.horaInicio,
      horaFin: legacy.horaFin,
      frecuenciaSemanas: activos > 0 ? String(activos) : frecuenciaSemanas,
      numSesiones: total > 0 ? String(total) : '',
    });
  };

  const actualizarFechas = (patch: { fechaInicio?: string; fechaFin?: string }) => {
    const fi = patch.fechaInicio ?? fechaInicio;
    const ff = patch.fechaFin ?? fechaFin;
    const total = totalSesiones(horarioDias, fi, ff);
    onChange({
      ...patch,
      numSesiones: total > 0 ? String(total) : '',
    });
  };

  const toggleDia = (diaSemana: number) => {
    const activo = diaSemanaActivo(horarioDias, diaSemana);
    const next = alternarDiaAtencion(horarioDias, diaSemana, !activo, plantillaHoras);
    emitir(next);
  };

  const cambiarHoraDia = (
    diaSemana: number,
    patch: Partial<Pick<HorarioDiaAtencion, 'horaInicio' | 'horaFin'>>
  ) => {
    const next = actualizarHorarioDia(horarioDias, diaSemana, patch);
    emitir(next);
  };

  const aplicarMismaHoraATodos = () => {
    const primero = diasDetalle[0];
    if (!primero?.horaInicio || !primero?.horaFin) return;
    emitir(sincronizarHorarioUnico(horarioDias, primero.horaInicio, primero.horaFin));
  };

  const horaParaFecha = (iso: string) => {
    const dow = diaSemanaDesdeFechaIso(iso);
    const slot = obtenerHorarioDia(horarioDias, dow);
    return slot?.horaInicio && slot?.horaFin
      ? `${slot.horaInicio}–${slot.horaFin}`
      : plantillaHoras.horaInicio && plantillaHoras.horaFin
        ? `${plantillaHoras.horaInicio}–${plantillaHoras.horaFin}`
        : '—';
  };

  return (
    <div className="rounded-lg border border-teal-100 bg-teal-50/25 px-3 py-3 space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
        Días y horario de atención <span className="text-red-500">*</span>
      </p>
      <p className="text-xs text-gray-600 -mt-2">
        Marque cada día de terapia y defina su hora de inicio y fin. Puede repetir la terapia en
        varios días con horarios distintos.
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:max-w-2xl">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">
            Inicio del programa <span className="text-red-500">*</span>
          </label>
          <FechaInput
            disabled={disabled}
            value={fechaInicio}
            onChange={(v) => actualizarFechas({ fechaInicio: v })}
            className={inputCompact}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">
            Fin del programa <span className="text-red-500">*</span>
          </label>
          <FechaInput
            disabled={disabled}
            value={fechaFin}
            min={fechaInicio || undefined}
            onChange={(v) => actualizarFechas({ fechaFin: v })}
            className={inputCompact}
          />
        </div>
      </div>

      <div>
        <label className="mb-2 block text-xs font-medium text-gray-700">
          Días de terapia <span className="text-red-500">*</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {DIAS_SEMANA_ATENCION.map((d) => {
            const seleccionado = diaSemanaActivo(horarioDias, d.iso);
            return (
              <button
                key={d.iso}
                type="button"
                disabled={disabled}
                onClick={() => toggleDia(d.iso)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  seleccionado
                    ? 'border-green-600 bg-green-600 text-white shadow-sm'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-green-300 hover:bg-green-50'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      {diasDetalle.length > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-gray-700">
              Horario por día <span className="text-red-500">*</span>
            </label>
            {diasDetalle.length > 1 ? (
              <button
                type="button"
                disabled={disabled}
                onClick={aplicarMismaHoraATodos}
                className="text-xs font-medium text-green-700 hover:underline disabled:opacity-50"
              >
                Usar la hora del primer día en todos
              </button>
            ) : null}
          </div>
          <div className="rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
            {diasDetalle.map((d) => (
              <div
                key={d.diaSemana}
                className="grid grid-cols-1 sm:grid-cols-[minmax(6rem,1fr)_1fr_1fr] gap-2 sm:gap-3 items-center px-3 py-2.5"
              >
                <span className="text-sm font-medium text-gray-800">{d.label}</span>
                <div>
                  <label className="sr-only">Hora inicio {d.label}</label>
                  <input
                    type="time"
                    disabled={disabled}
                    value={d.horaInicio}
                    onChange={(e) =>
                      cambiarHoraDia(d.diaSemana, { horaInicio: e.target.value })
                    }
                    className={`${inputCompact} max-w-full`}
                  />
                </div>
                <div>
                  <label className="sr-only">Hora fin {d.label}</label>
                  <input
                    type="time"
                    disabled={disabled}
                    value={d.horaFin}
                    onChange={(e) => cambiarHoraDia(d.diaSemana, { horaFin: e.target.value })}
                    className={`${inputCompact} max-w-full`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          Seleccione al menos un día de terapia para definir el horario de cada sesión.
        </p>
      )}

      <div className="max-w-xs">
        <label className="mb-1 block text-xs font-medium text-gray-700">Sesiones / semana</label>
        <input
          type="text"
          readOnly
          tabIndex={-1}
          value={sesionesPorSemana > 0 ? String(sesionesPorSemana) : frecuenciaSemanas || '—'}
          title="Se calcula según los días de terapia seleccionados"
          className={`${inputCompact} max-w-[5rem] cursor-default bg-gray-100 text-gray-700`}
        />
      </div>

      {fechaInicio && fechaFin && fechaFin >= fechaInicio && sesionesPorSemana > 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-700">
            Sesiones según días de terapia
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Cada fecha usa el horario del día correspondiente (
            {diasTerapiaLabel || 'días marcados'}).
          </p>
          <p className="mt-1.5 text-sm text-gray-600">
            {diasTerapiaLabel ? (
              <span className="font-medium text-gray-800">{diasTerapiaLabel}</span>
            ) : null}
            {diasTerapiaLabel && rangoProgramaLabel ? ' · ' : null}
            {rangoProgramaLabel}
            {totalSesionesProgramaCount > 0 ? (
              <>
                {' '}
                · <span className="font-semibold text-green-800">{totalSesionesProgramaCount}</span>{' '}
                {totalSesionesProgramaCount === 1 ? 'sesión' : 'sesiones'}
              </>
            ) : null}
          </p>

          {fechasSesion.length > 0 ? (
            <div className="mt-3 max-h-52 overflow-y-auto rounded-lg border border-gray-100 bg-gray-50/80 p-2">
              <div className="flex flex-wrap gap-1.5">
                {fechasSesion.map((iso, index) => {
                  const { dia, num, mes } = etiquetaCortaFechaIso(iso);
                  const esPrimera = index === 0;
                  const esUltima = index === fechasSesion.length - 1;
                  const horario = horaParaFecha(iso);
                  return (
                    <div
                      key={iso}
                      className={`flex w-[3.75rem] flex-col items-center gap-0.5 rounded-lg border border-green-200 bg-green-50 px-1 py-1.5 ${
                        esPrimera || esUltima
                          ? 'border-green-500 bg-green-100 ring-1 ring-green-400/40'
                          : ''
                      }`}
                      title={`${formatearFechaDdMmYyyy(iso)} (${dia}) · ${horario}`}
                    >
                      {esPrimera ? (
                        <span className="text-[8px] font-bold uppercase text-green-800">Inicio</span>
                      ) : esUltima ? (
                        <span className="text-[8px] font-bold uppercase text-green-800">Fin</span>
                      ) : (
                        <span className="text-[9px] font-semibold uppercase text-gray-500">{dia}</span>
                      )}
                      <span className="text-sm font-bold text-gray-800">{num}</span>
                      <span className="text-[9px] uppercase text-gray-400">{mes}</span>
                      <span className="text-[8px] text-gray-600 leading-tight text-center">
                        {horario}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {totalSesionesProgramaCount === 0 ? (
            <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
              En ese rango no hay días que coincidan con los días de terapia elegidos. Amplíe el
              período o cambie los días marcados.
            </p>
          ) : null}

          {diasDetalle.some((d) => !d.horaInicio || !d.horaFin) ? (
            <p className="mt-2 text-xs text-amber-800">
              Complete hora de inicio y fin en cada día seleccionado.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
