'use client';

import type { EvaluacionSeguimientoInput } from '@/lib/consultaBd';
import { tallaCmDesdeMetros } from '@/lib/signosVitales';
import { toNumberOrNull } from '@/lib/registroSeguimientoBd';

type Props = {
  consulta: EvaluacionSeguimientoInput | null | undefined;
  consultaId?: string;
  pacienteId?: string;
};

function texto(v: string | number | null | undefined): string {
  const s = String(v ?? '').trim();
  return s || '—';
}

function fila(label: string, value: string, mono = false) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-green-800">{label}</dt>
      <dd
        className={`mt-0.5 text-sm text-gray-800 ${mono ? 'font-mono font-semibold text-green-900' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}

export default function ConsultaResumenPanel({
  consulta,
  consultaId = '',
}: Props) {
  const c = consulta;

  const hayDatos =
    !!c &&
    !!(
      c.motivoConsulta ||
      c.peso ||
      c.talla ||
      c.temperatura ||
      c.diagnosticoCie10 ||
      c.medicamentos
    );

  const cieCodigo = texto(c?.diagnosticoCie10);
  const cieNombre = texto(c?.diagnosticoCie10Nombre);

  return (
    <section className="rounded-xl border border-green-200 bg-gradient-to-br from-green-50/90 to-emerald-50/50 p-5 space-y-4">
      <div>
        <h4 className="text-sm font-bold text-green-900 uppercase tracking-wide">
          Resumen de evaluación
        </h4>
        <p className="text-[11px] text-green-800 mt-1 leading-snug">
          <span className="font-semibold">Fuente:</span> datos registrados en{' '}
          <span className="font-mono">POST /consulta</span>
          {consultaId ? (
            <>
              {' '}
              · <span className="font-mono">consulta_id</span> {consultaId.slice(0, 8)}…
            </>
          ) : null}
          .
        </p>
      </div>

      {!hayDatos ? (
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Complete y guarde la evaluación en el paso anterior para ver el resumen aquí.
        </p>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {fila('Peso (kg)', texto(c?.peso))}
          {fila(
            'Estatura (cm)',
            c?.talla ? `${tallaCmDesdeMetros(toNumberOrNull(c.talla))} cm` : '—'
          )}
          {fila('Temperatura (°C)', texto(c?.temperatura))}
          {fila('IMC', texto(c?.imc))}
          <div className="sm:col-span-2 lg:col-span-3">
            {fila('Motivo de consulta', texto(c?.motivoConsulta))}
          </div>
          {fila('Condición del expediente', texto(c?.condicionPaciente))}
          <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-green-100 bg-white/70 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-green-800 mb-1">
              Diagnóstico CIE-11 (consulta)
            </p>
            {cieCodigo !== '—' ? (
              <>
                <p className="font-mono text-sm font-bold text-green-900">{cieCodigo}</p>
                {cieNombre !== '—' ? (
                  <p className="mt-1 text-sm text-green-800">{cieNombre}</p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-gray-500">Sin CIE-11 en la consulta</p>
            )}
          </div>
          {c?.medicamentos?.trim() ? (
            <div className="sm:col-span-2 lg:col-span-3">
              {fila('Medicamentos', texto(c.medicamentos))}
            </div>
          ) : null}
        </dl>
      )}
    </section>
  );
}
