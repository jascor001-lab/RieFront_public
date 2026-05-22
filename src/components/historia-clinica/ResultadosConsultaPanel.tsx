'use client';

import {
  etiquetaResultadoEnLista,
  etiquetaTipoResultado,
  type ResultadoItem,
} from '@/lib/resultadoBd';

type Props = {
  resultados: ResultadoItem[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  consultaId?: string;
  onVolver: () => void;
  cargando?: boolean;
};

function textoCampo(v: string | boolean | undefined | null): string | null {
  if (v == null) return null;
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  const s = String(v).trim();
  return s || null;
}

export default function ResultadosConsultaPanel({
  resultados,
  selectedIndex,
  onSelectIndex,
  consultaId = '',
  onVolver,
  cargando = false,
}: Props) {
  const total = resultados.length;
  const activo = total > 0 ? resultados[selectedIndex] : undefined;
  const field = (label: string, value: string, multiline = false) => (
    <div className={multiline ? 'md:col-span-2' : ''}>
      <label className="block text-xs font-semibold text-gray-500 mb-1">{label}</label>
      {multiline ? (
        <textarea
          value={value}
          readOnly
          rows={3}
          className="w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-100"
        />
      ) : (
        <input
          value={value}
          readOnly
          className="w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-100"
        />
      )}
    </div>
  );

  return (
    <div className="space-y-5">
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

      <p className="text-sm text-gray-600">
        Los <strong>resultados</strong> pertenecen a la consulta registrada (modelo{' '}
        <span className="font-mono text-xs">Resultado</span> → <span className="font-mono text-xs">consulta_id</span>
        ).
        {consultaId ? (
          <>
            {' '}
            Consulta activa:{' '}
            <span className="font-mono text-xs text-gray-800">{consultaId.slice(0, 8)}…</span>
          </>
        ) : null}
      </p>

      {cargando ? (
        <p className="text-sm text-gray-500 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
          Buscando resultados…
        </p>
      ) : total === 0 ? (
        <p className="text-sm text-gray-500 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
          No hay resultados registrados para esta consulta. Guarde la consulta en el paso anterior y agregue un
          resultado en el paso 2.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 max-w-xl">
            <label htmlFor="resultado-seleccion" className="text-sm font-semibold text-gray-700 shrink-0">
              Resultado
            </label>
            <select
              id="resultado-seleccion"
              value={selectedIndex}
              onChange={(e) => onSelectIndex(Number(e.target.value))}
              className="w-full min-w-0 flex-1 appearance-none rounded-xl border border-gray-200 bg-white py-2.5 pl-3 pr-10 text-sm font-semibold text-green-800 shadow-sm cursor-pointer bg-[length:1.25rem] bg-[right_0.65rem_center] bg-no-repeat focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/25"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2315803d'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`,
              }}
            >
              {resultados.map((r, index) => (
                <option key={`res-opt-${r.id}-${index}`} value={index}>
                  {etiquetaResultadoEnLista(r, index)}
                </option>
              ))}
            </select>
          </div>

          {activo && (() => {
            const dx = textoCampo(activo.diagnostico);
            const cie = textoCampo(activo.codigoCie10);
            const serv = textoCampo(activo.servicioDerivado);
            const tipo = etiquetaTipoResultado(activo.tipoResultado);
            const ind = textoCampo(activo.indicaciones);
            const seg = textoCampo(activo.requiereSeguimiento);
            const rev = textoCampo(activo.fechaSgteRevision);
            const hayAlguno = !!(dx || cie || serv || tipo !== '—' || ind || seg || rev);
            if (!hayAlguno) {
              return (
                <p className="text-sm text-gray-500 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                  Este resultado no tiene campos con datos en la respuesta.
                </p>
              );
            }
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-gray-100 bg-white/80 p-4">
                {dx && field('Diagnóstico', dx, true)}
                {cie && field('Diagnóstico CIE-10 (OMS)', cie)}
                {serv && field('Servicio derivado', serv)}
                {tipo !== '—' && field('Tipo de resultado', tipo)}
                {ind && field('Indicaciones', ind, true)}
                {seg && field('Requiere seguimiento', seg)}
                {rev && field('Fecha siguiente revisión', rev)}
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
