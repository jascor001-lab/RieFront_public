'use client';

import { OPCIONES_ESTADO_PACIENTE_CONSULTA } from '@/lib/consultaBd';
import type { RegistroSeguimientoInput } from '@/lib/registroSeguimientoBd';
import { tallaCmDesdeMetros } from '@/lib/signosVitales';
import { toNumberOrNull } from '@/lib/registroSeguimientoBd';

type Props = {
  consulta: RegistroSeguimientoInput | null | undefined;
  motivoSugeridoCita?: string;
  consultaId?: string;
};

function texto(v: string | number | null | undefined): string {
  const s = String(v ?? '').trim();
  return s || '—';
}

function etiquetaEstadoPaciente(raw: string | undefined): string {
  const v = String(raw ?? '').trim();
  return OPCIONES_ESTADO_PACIENTE_CONSULTA.find((o) => o.value === v)?.label ?? (v || '—');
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
  motivoSugeridoCita = '',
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
      c.medicamentos ||
      (c.alergias && c.alergias.length > 0) ||
      c.sinAlergias
    );

  const alergiasTxt = c?.sinAlergias
    ? 'No presenta alergias'
    : c?.alergias?.length
      ? c.alergias.map((a) => a.nombre).filter(Boolean).join(', ')
      : '—';

  const cieCodigo = texto(c?.diagnosticoCie10);
  const cieNombre = texto(c?.diagnosticoCie10Nombre);

  return (
    <section className="rounded-xl border border-green-200 bg-gradient-to-br from-green-50/90 to-emerald-50/50 p-5 space-y-4">
      <div>
        <h4 className="text-sm font-bold text-green-900 uppercase tracking-wide">
          Resumen de 1. Consulta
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
          . El CIE-10 de la consulta se vincula al guardar el resultado (no se repite en este paso).
        </p>
      </div>

      {!hayDatos ? (
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Complete y guarde la consulta en el paso 1 para ver el resumen aquí.
        </p>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {fila('Peso (kg)', texto(c?.peso))}
          {fila(
            'Estatura (cm)',
            c?.talla
              ? `${tallaCmDesdeMetros(toNumberOrNull(c.talla))} cm`
              : '—'
          )}
          {fila('Temperatura (°C)', texto(c?.temperatura))}
          {fila('IMC', texto(c?.imc))}
          <div className="sm:col-span-2 lg:col-span-3">
            {fila('Motivo de consulta', texto(c?.motivoConsulta))}
          </div>
          {motivoSugeridoCita ? (
            <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-teal-100 bg-teal-50/80 px-3 py-2 text-xs text-teal-900">
              <span className="font-semibold">Referencia de la cita:</span> {motivoSugeridoCita}
            </div>
          ) : null}
          {fila('Estado del paciente (atención)', etiquetaEstadoPaciente(c?.estadoPaciente))}
          {fila('Condición del expediente', texto(c?.condicionPaciente))}
          <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-green-100 bg-white/70 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-green-800 mb-1">
              Diagnóstico CIE-10 (consulta)
            </p>
            {cieCodigo !== '—' ? (
              <>
                <p className="font-mono text-sm font-bold text-green-900">{cieCodigo}</p>
                {cieNombre !== '—' ? (
                  <p className="mt-1 text-sm text-green-800">{cieNombre}</p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-gray-500">Sin CIE-10 en la consulta</p>
            )}
          </div>
          <div className="sm:col-span-2 lg:col-span-3">{fila('Alergias', alergiasTxt)}</div>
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
