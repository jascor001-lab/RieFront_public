'use client';

import { useCallback, useEffect, useState } from 'react';
import ConsultaResumenPanel from '@/components/historia-clinica/ConsultaResumenPanel';
import ResultadoSeguimientoForm from '@/components/historia-clinica/ResultadoSeguimientoForm';
import type { RegistroSeguimientoInput } from '@/lib/registroSeguimientoBd';
import {
  etiquetaResultadoEnLista,
  etiquetaTipoResultado,
  guardarResultadoEnBd,
  listarResultadosSeguimiento,
  resultadoItemAFormulario,
  resultadoSeguimientoVacio,
  type ResultadoItem,
  type ResultadoSeguimientoInput,
} from '@/lib/resultadoApi';

type Props = {
  consultaId: string;
  pacienteId?: string;
  dni?: string;
  codigoHistoria?: string;
  /** Datos del paso 1 para resumen (solo lectura en paso 2). */
  consultaResumen?: RegistroSeguimientoInput | null;
  motivoSugeridoCita?: string;
  onVolver?: () => void;
  /** Tras guardar correctamente. */
  onGuardado?: () => void | Promise<void>;
};

export default function SeguimientoResultadosSection({
  consultaId,
  pacienteId = '',
  dni = '',
  codigoHistoria = '',
  consultaResumen = null,
  motivoSugeridoCita = '',
  onVolver,
  onGuardado,
}: Props) {
  const [resultados, setResultados] = useState<ResultadoItem[]>([]);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [indiceActivo, setIndiceActivo] = useState(0);
  const [modoNuevo, setModoNuevo] = useState(false);
  const [form, setForm] = useState<ResultadoSeguimientoInput>(() =>
    resultadoSeguimientoVacio(consultaId)
  );

  const cid = consultaId.trim();

  const recargar = useCallback(async () => {
    if (!dni.trim() && !pacienteId.trim() && !cid) {
      setResultados([]);
      return;
    }
    setCargando(true);
    setError('');
    try {
      const lista = await listarResultadosSeguimiento({
        consultaId: cid,
        pacienteId,
        dni,
      });
      const sorted = [...lista].sort((a, b) => {
        const aMs = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
        const bMs = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
        return aMs - bMs;
      });
      setResultados(sorted);
      if (sorted.length > 0 && !modoNuevo) {
        setIndiceActivo(sorted.length - 1);
      }
    } catch {
      setResultados([]);
      setError('No se pudieron cargar los resultados.');
    } finally {
      setCargando(false);
    }
  }, [cid, pacienteId, dni, modoNuevo]);

  useEffect(() => {
    setForm((prev) => ({ ...prev, consultaId: cid }));
    void recargar();
  }, [cid, pacienteId, dni, recargar]);

  const iniciarNuevoResultado = () => {
    setModoNuevo(true);
    setForm(resultadoSeguimientoVacio(cid));
    setError('');
    setAviso('');
  };

  const verResultado = (index: number) => {
    const item = resultados[index];
    if (!item) return;
    setModoNuevo(false);
    setIndiceActivo(index);
    setForm(resultadoItemAFormulario(item, cid));
    setError('');
    setAviso('');
  };

  const handleGuardar = async () => {
    if (!modoNuevo) {
      setError('Pulse «Agregar resultado» para registrar uno nuevo.');
      return;
    }
    setGuardando(true);
    setError('');
    setAviso('');
    try {
      await guardarResultadoEnBd(
        { ...form, consultaId: cid },
        { cie10DesdeConsulta: consultaResumen?.diagnosticoCie10 ?? '' }
      );
      setModoNuevo(false);
      await recargar();
      onGuardado?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el resultado.');
    } finally {
      setGuardando(false);
    }
  };

  const activo = resultados[indiceActivo];
  const soloLectura = !modoNuevo && resultados.length > 0;

  return (
    <div className="space-y-6">
      {onVolver ? (
        <button
          type="button"
          onClick={onVolver}
          className="inline-flex items-center gap-2 text-sm font-semibold text-green-700 hover:text-green-900 transition-colors"
        >
          <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Volver a 1. Consulta
        </button>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">
            Resultados registrados{cid ? '' : ' (sin consulta vinculada)'}
          </h3>
          <p className="text-xs text-gray-600 mt-1">
            Cada resultado se guarda con <span className="font-mono">consulta_id</span> en{' '}
            <span className="font-mono">POST /resultado</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={iniciarNuevoResultado}
          disabled={!cid || guardando}
          className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-green-600 bg-white px-5 py-2.5 text-sm font-bold text-green-700 shadow-sm transition-colors hover:bg-green-600 hover:text-white disabled:opacity-50"
        >
          + Agregar resultado
        </button>
      </div>

      {!cid ? (
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          Guarde la consulta en el paso 1 para obtener el <span className="font-mono">consulta_id</span> y
          poder registrar resultados.
        </p>
      ) : null}

      {cargando ? (
        <p className="text-sm text-gray-500">Cargando resultados…</p>
      ) : null}

      {resultados.length > 0 ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 max-w-xl">
          <label htmlFor="res-lista" className="text-sm font-semibold text-gray-700 shrink-0">
            Ver resultado
          </label>
          <select
            id="res-lista"
            value={modoNuevo ? '__nuevo__' : String(indiceActivo)}
            onChange={(e) => {
              const v = e.target.value;
              if (v === '__nuevo__') {
                iniciarNuevoResultado();
                return;
              }
              verResultado(Number(v));
            }}
            className="w-full min-w-0 flex-1 rounded-xl border border-gray-200 bg-white py-2.5 px-3 text-sm font-semibold text-green-800"
          >
            <option value="__nuevo__">— Nuevo resultado —</option>
            {resultados.map((r, i) => (
              <option key={`${r.id}-${i}`} value={i}>
                {etiquetaResultadoEnLista(r, i)}
              </option>
            ))}
          </select>
        </div>
      ) : (
        !cargando &&
        cid && (
          <p className="text-sm text-gray-600 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
            No hay resultados para esta consulta. Pulse <strong>Agregar resultado</strong>.
          </p>
        )
      )}

      <ConsultaResumenPanel
        consulta={consultaResumen}
        motivoSugeridoCita={motivoSugeridoCita}
        consultaId={cid}
      />

      {soloLectura && activo && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Viendo un resultado guardado (solo lectura). Para registrar otro, pulse{' '}
          <strong>Agregar resultado</strong>.
        </div>
      )}

      <ResultadoSeguimientoForm
        value={form}
        onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        consultaId={cid}
        readOnly={soloLectura}
        disabled={guardando || !cid}
      />

      {(error || aviso) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm whitespace-pre-line ${
            error ? 'border-red-200 bg-red-50 text-red-700' : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {error || aviso}
        </div>
      )}

      {modoNuevo && cid ? (
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={handleGuardar}
            disabled={guardando}
            className="px-7 py-3 bg-green-600 text-white rounded-xl text-base font-semibold disabled:opacity-60"
          >
            {guardando ? 'Guardando…' : 'Guardar resultado'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
