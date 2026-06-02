'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { EvaluacionSeguimientoInput } from '@/lib/consultaBd';
import type { ResumenModuloExpediente } from '@/lib/expedienteTerapeutico';
import {
  etiquetaResultadoEnLista,
  listarResultadosPorPaciente,
  listarResultadosSeguimiento,
  type ResultadoItem,
} from '@/lib/resultadoApi';
import { textoResultadoParaPdf } from '@/lib/resultadoBd';

type Props = {
  consultaId: string;
  pacienteId?: string;
  dni?: string;
  tipoDocumento?: string;
  tipoDocumentoId?: number;
  consultaResumen?: EvaluacionSeguimientoInput | null;
  expedienteResumen?: ResumenModuloExpediente[];
  onVolver?: () => void;
  onIrInformes?: () => void;
};

export default function SeguimientoResultadosSection({
  consultaId,
  pacienteId = '',
  dni = '',
  tipoDocumento = 'DNI',
  tipoDocumentoId,
  expedienteResumen = [],
  onVolver,
  onIrInformes,
}: Props) {
  const [resultados, setResultados] = useState<ResultadoItem[]>([]);
  const [resultadosPaciente, setResultadosPaciente] = useState<ResultadoItem[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [indiceConsulta, setIndiceConsulta] = useState('');
  const [indiceHistorialPaciente, setIndiceHistorialPaciente] = useState('');

  const cid = consultaId.trim();
  const modulosConDatos = expedienteResumen.filter((m) => m.texto.trim());
  const cargaGenRef = useRef(0);

  const recargar = useCallback(async () => {
    const gen = ++cargaGenRef.current;
    const pid = pacienteId.trim();
    const dniTrim = dni.trim();
    if (!dniTrim && !pid && !cid) {
      setResultados([]);
      setResultadosPaciente([]);
      setIndiceConsulta('');
      setIndiceHistorialPaciente('');
      return;
    }
    setCargando(true);
    setError('');
    setResultados([]);
    setResultadosPaciente([]);
    setIndiceConsulta('');
    setIndiceHistorialPaciente('');
    try {
      const optsPaciente = {
        pacienteId: pid,
        dni: dniTrim,
        codigoDoc: tipoDocumento.trim().toUpperCase() || 'DNI',
        tipoDocumentoId,
      };
      const [listaConsulta, listaPaciente] = await Promise.all([
        cid
          ? listarResultadosSeguimiento({ consultaId: cid, ...optsPaciente })
          : Promise.resolve([] as ResultadoItem[]),
        pid || dniTrim
          ? listarResultadosPorPaciente(optsPaciente)
          : Promise.resolve([] as ResultadoItem[]),
      ]);

      const sortByFecha = (a: ResultadoItem, b: ResultadoItem) => {
        const aMs = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
        const bMs = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
        return aMs - bMs;
      };

      if (gen !== cargaGenRef.current) return;

      const sortedConsulta = [...listaConsulta].sort(sortByFecha);
      const sortedPaciente = [...listaPaciente].sort(sortByFecha);

      setResultados(sortedConsulta);
      setResultadosPaciente(sortedPaciente);
      setIndiceConsulta(sortedConsulta.length > 0 ? String(sortedConsulta.length - 1) : '');
      setIndiceHistorialPaciente(
        sortedPaciente.length > 0 ? String(sortedPaciente.length - 1) : ''
      );
    } catch {
      if (gen !== cargaGenRef.current) return;
      setResultados([]);
      setResultadosPaciente([]);
      setError('No se pudieron cargar los resultados.');
    } finally {
      if (gen === cargaGenRef.current) setCargando(false);
    }
  }, [cid, pacienteId, dni, tipoDocumento, tipoDocumentoId]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const resultadoConsulta =
    indiceConsulta !== '' ? resultados[Number(indiceConsulta)] : undefined;
  const resultadoHistorial =
    indiceHistorialPaciente !== ''
      ? resultadosPaciente[Number(indiceHistorialPaciente)]
      : undefined;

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
          Volver al expediente
        </button>
      ) : null}

      <div>
        <h3 className="text-sm font-semibold text-gray-800">Resultados de la sesión</h3>
        <p className="text-xs text-gray-600 mt-1">
          Solo consulta de información ya registrada. El plan, la evolución y nuevos resultados se
          gestionan en el expediente (módulos 4 y 5).
        </p>
      </div>

      {!cid ? (
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          Guarde la consulta en el expediente para vincular los resultados de esta atención.
        </p>
      ) : null}

      {cargando ? <p className="text-sm text-gray-500">Cargando resultados…</p> : null}

      {error ? (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          {error}
        </p>
      ) : null}

      {resultados.length > 0 ? (
        <section className="rounded-xl border border-green-100 bg-green-50/40 p-4 space-y-3">
          <h4 className="text-sm font-bold text-green-900">
            Resultados de esta consulta ({resultados.length})
          </h4>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <label htmlFor="res-lista" className="text-sm font-semibold text-gray-700 shrink-0">
              Ver resultado
            </label>
            <select
              id="res-lista"
              value={indiceConsulta}
              onChange={(e) => setIndiceConsulta(e.target.value)}
              className="w-full min-w-0 flex-1 rounded-xl border border-gray-200 bg-white py-2.5 px-3 text-sm font-semibold text-green-800"
            >
              {resultados.map((r, i) => (
                <option key={`${r.id}-${i}`} value={String(i)}>
                  {etiquetaResultadoEnLista(r, i)}
                </option>
              ))}
            </select>
          </div>
          {resultadoConsulta ? (
            <pre className="rounded-lg border border-white bg-white/90 px-3 py-3 text-xs text-gray-600 whitespace-pre-wrap font-sans leading-relaxed max-h-56 overflow-y-auto">
              {textoResultadoParaPdf(resultadoConsulta).trim() || 'Sin detalle.'}
            </pre>
          ) : null}
        </section>
      ) : null}

      {modulosConDatos.length > 0 ? (
        <section className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 space-y-3">
          <h4 className="text-sm font-bold text-emerald-900">Expediente (módulos con datos)</h4>
          <div className="grid gap-2">
            {modulosConDatos.map((m) => (
              <details
                key={`${m.num}-${m.label}`}
                className="rounded-lg border border-white bg-white/90"
              >
                <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-gray-800">
                  {m.num}. {m.label}
                </summary>
                <pre className="px-3 pb-3 text-xs text-gray-600 whitespace-pre-wrap font-sans leading-relaxed">
                  {m.texto.trim()}
                </pre>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {resultadosPaciente.length > 0 ? (
        <section className="rounded-xl border border-violet-100 bg-violet-50/40 p-4 space-y-3">
          <h4 className="text-sm font-bold text-violet-900">
            Historial del paciente ({resultadosPaciente.length})
          </h4>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <label htmlFor="historial-paciente" className="text-sm font-semibold text-violet-900 shrink-0">
              Ver resultado
            </label>
            <select
              id="historial-paciente"
              value={indiceHistorialPaciente}
              onChange={(e) => setIndiceHistorialPaciente(e.target.value)}
              className="w-full min-w-0 flex-1 rounded-xl border border-violet-200 bg-white py-2.5 px-3 text-sm font-medium text-violet-900"
            >
              {resultadosPaciente.map((r, i) => {
                const otra = r.consultaId && r.consultaId !== cid ? ' · otra consulta' : '';
                return (
                  <option key={`${r.id || 'r'}-${i}`} value={String(i)}>
                    {etiquetaResultadoEnLista(r, i)}
                    {otra}
                  </option>
                );
              })}
            </select>
          </div>
          {resultadoHistorial ? (
            <pre className="rounded-lg border border-white bg-white/90 px-3 py-3 text-xs text-gray-600 whitespace-pre-wrap font-sans leading-relaxed max-h-56 overflow-y-auto">
              {textoResultadoParaPdf(resultadoHistorial).trim() || 'Sin detalle.'}
            </pre>
          ) : null}
        </section>
      ) : null}

      {onIrInformes ? (
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onIrInformes}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-violet-600 bg-violet-50 px-6 py-3 text-sm font-bold text-violet-800 hover:bg-violet-100"
          >
            Continuar a informes y consentimientos →
          </button>
        </div>
      ) : null}
    </div>
  );
}
