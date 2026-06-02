'use client';

import type { EvolucionSesion, PlanIntervencion } from '@/lib/planIntervencionSync';
import { etiquetaEstadoProgramaTerapia } from '@/lib/catalogoProgramaTerapia';
import { etiquetaModalidadSesion } from '@/lib/catalogoTablasMaestras';
import { formatearFechaDdMmYyyy, pareceFechaIso } from '@/lib/fechaPeru';
import { formatearHorarioDiasTexto } from '@/lib/planHorarioAtencion';

function Linea({ label, value }: { label: string; value?: string | boolean }) {
  if (typeof value === 'boolean') {
    return (
      <p className="text-sm text-gray-700">
        <span className="font-medium text-gray-800">{label}:</span>{' '}
        {value ? 'Sí' : 'No'}
      </p>
    );
  }
  const v = String(value ?? '').trim();
  if (!v) return null;
  const mostrar = pareceFechaIso(v) ? formatearFechaDdMmYyyy(v) : v;
  return (
    <p className="text-sm text-gray-700">
      <span className="font-medium text-gray-800">{label}:</span> {mostrar}
    </p>
  );
}

type PlanProps = {
  plan: PlanIntervencion;
  titulo?: string;
};

const CAMPOS_PLAN: { key: keyof PlanIntervencion; label: string }[] = [
  { key: 'programaTerapiaNombre', label: 'Programa' },
  { key: 'especialidadNombre', label: 'Tipo de terapia / especialidad' },
  { key: 'terapiaEspecificaNombre', label: 'Terapia específica' },
  { key: 'modalidad', label: 'Modalidad' },
  { key: 'estadoPrograma', label: 'Estado' },
  { key: 'numSesiones', label: 'Nº sesiones' },
  { key: 'frecuenciaSemanas', label: 'Frecuencia (sesiones/semana)' },
  { key: 'terapeutaNombre', label: 'Terapeuta' },
  { key: 'objetivos', label: 'Objetivos' },
  { key: 'fechaInicio', label: 'Inicio programa' },
  { key: 'fechaFin', label: 'Fin programa' },
];

export function PlanIntervencionResumen({ plan, titulo = 'Plan de intervención' }: PlanProps) {
  const horarioTexto = formatearHorarioDiasTexto(plan.horarioDias ?? []);
  const lineas = CAMPOS_PLAN.map(({ key, label }) => {
    const raw = plan[key];
    let value: string | undefined =
      typeof raw === 'string' ? raw : undefined;
    if (key === 'modalidad' && typeof raw === 'string') {
      value = etiquetaModalidadSesion(raw) || raw;
    }
    if (key === 'estadoPrograma' && typeof raw === 'string') {
      value = etiquetaEstadoProgramaTerapia(raw);
    }
    return <Linea key={key} label={label} value={value} />;
  }).filter((node) => node !== null);
  if (horarioTexto) {
    lineas.push(<Linea key="horario" label="Días y horarios" value={horarioTexto} />);
  } else if (plan.horaInicio || plan.horaFin) {
    lineas.push(
      <Linea
        key="horario-legacy"
        label="Horario"
        value={[plan.horaInicio, plan.horaFin].filter(Boolean).join(' – ')}
      />
    );
  }

  if (lineas.length === 0) {
    return (
      <div className="rounded-xl border border-teal-100 bg-teal-50/30 px-4 py-3">
        <p className="text-sm font-semibold text-teal-900">{titulo}</p>
        <p className="text-xs text-gray-500 mt-1">
          Sin datos. Seleccione un programa y objetivos en el plan de intervención.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-teal-100 bg-teal-50/30 px-4 py-3 space-y-2">
      <p className="text-sm font-semibold text-teal-900">{titulo}</p>
      <p className="text-xs text-gray-500">Datos del expediente (módulo 4). Solo lectura aquí.</p>
      <div className="space-y-1">{lineas}</div>
    </div>
  );
}

type EvolucionProps = {
  evolucion: EvolucionSesion;
  titulo?: string;
};

export function EvolucionSesionResumen({
  evolucion,
  titulo = 'Seguimiento evolutivo',
}: EvolucionProps) {
  const lineas: React.ReactNode[] = [
    <Linea key="fec" label="Fecha de sesión" value={evolucion.fecha} />,
    <Linea key="act" label="Actividad realizada" value={evolucion.actividadRealizada} />,
    <Linea key="res" label="Respuesta del paciente" value={evolucion.respuestaPaciente} />,
    <Linea key="obs" label="Observaciones" value={evolucion.observaciones} />,
  ];
  if (evolucion.requiereSeguimiento) {
    lineas.push(<Linea key="req" label="Requiere seguimiento" value={true} />);
    lineas.push(<Linea key="fseg" label="Fecha de seguimiento" value={evolucion.fechaSeguimiento} />);
  }

  if (lineas.length === 0) {
    return (
      <div className="rounded-xl border border-emerald-100 bg-emerald-50/30 px-4 py-3">
        <p className="text-sm font-semibold text-emerald-900">{titulo}</p>
        <p className="text-xs text-gray-500 mt-1">Sin datos. Complételo en el módulo 5 del expediente.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-100 bg-emerald-50/30 px-4 py-3 space-y-2">
      <p className="text-sm font-semibold text-emerald-900">{titulo}</p>
      <p className="text-xs text-gray-500">Datos del expediente (módulo 5). Solo lectura aquí.</p>
      <div className="space-y-1">{lineas}</div>
    </div>
  );
}
