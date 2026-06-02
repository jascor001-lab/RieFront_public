'use client';

import { useEffect, useId, useState } from 'react';
import type { ResultadoItem } from '@/lib/resultadoBd';
import { etiquetaTipoResultado, textoResultadoParaPdf } from '@/lib/resultadoBd';
import { formatearFechaDdMmYyyy } from '@/lib/fechaPeru';

type Props = {
  resultado: ResultadoItem | null;
  indice: number;
};

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-5 w-5 shrink-0 transition-transform duration-300 ease-out ${
        open ? 'rotate-180 text-blue-700' : 'text-gray-400'
      }`}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.24 4.5a.75.75 0 01-1.08 0l-4.24-4.5a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function etiquetaFechaResultado(raw: string | undefined): string {
  const t = String(raw ?? '').trim();
  if (!t) return '';
  const soloFecha = t.slice(0, 10);
  const fmt = formatearFechaDdMmYyyy(soloFecha);
  if (fmt) return fmt;
  return t.length > 16 ? t.slice(0, 16) : t;
}

export function ResultadoAtencionDetalle({ resultado, indice }: Props) {
  const [abierto, setAbierto] = useState(false);
  const panelId = useId();
  const headerId = useId();

  useEffect(() => {
    setAbierto(false);
  }, [resultado?.id, indice]);

  if (!resultado) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-sm text-gray-500 text-center">
        No hay resultados para esta atención.
      </div>
    );
  }

  const texto = textoResultadoParaPdf(resultado);
  const titulo = `Resultado ${indice + 1} · ${etiquetaTipoResultado(resultado.tipoResultado)}`;
  const fecha = etiquetaFechaResultado(resultado.fechaCreacion);

  return (
    <section
      className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-[border-color,box-shadow] duration-300 ${
        abierto ? 'border-blue-200 shadow-md shadow-blue-100/40' : 'border-blue-100'
      }`}
    >
      <button
        type="button"
        id={headerId}
        aria-expanded={abierto}
        aria-controls={panelId}
        onClick={() => setAbierto((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2"
      >
        <div className="min-w-0">
          <h5 className="text-sm font-bold text-blue-900 truncate">{titulo}</h5>
          {fecha && !abierto ? (
            <p className="mt-0.5 text-xs text-gray-500">Registrado {fecha}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {fecha && abierto ? (
            <span className="text-xs text-gray-500 hidden sm:inline">{fecha}</span>
          ) : null}
          <ChevronIcon open={abierto} />
        </div>
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={headerId}
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          abierto ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-blue-50 px-4 pb-4 pt-2">
            <pre className="text-sm text-gray-700 whitespace-pre-wrap font-sans leading-relaxed bg-blue-50/40 rounded-xl p-4 border border-blue-50">
              {texto}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
