'use client';

import { useId, useState, type ReactNode } from 'react';
import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';
import { consentimientosCompletos } from '@/lib/expedienteWizard';

type Props = {
  value: ExpedienteTerapeutico;
  onChange: (next: ExpedienteTerapeutico) => void;
  disabled?: boolean;
  isSaving?: boolean;
};

const inputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  );
}

function ChevronIcon({ open, className = 'text-gray-400' }: { open: boolean; className?: string }) {
  return (
    <svg
      className={`h-5 w-5 shrink-0 transition-transform duration-300 ease-out ${
        open ? `rotate-180 ${className}` : className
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

function SeccionAcordeon({
  titulo,
  resumen,
  abierto,
  onToggle,
  bordeAbierto,
  bordeCerrado,
  chevronColor,
  tituloClassName,
  children,
}: {
  titulo: string;
  resumen?: string;
  abierto: boolean;
  onToggle: () => void;
  bordeAbierto: string;
  bordeCerrado: string;
  chevronColor: string;
  tituloClassName: string;
  children: ReactNode;
}) {
  const panelId = useId();
  const headerId = useId();

  return (
    <section
      className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-[border-color,box-shadow] duration-300 ${
        abierto ? bordeAbierto : bordeCerrado
      }`}
    >
      <button
        type="button"
        id={headerId}
        aria-expanded={abierto}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500/30 focus-visible:ring-offset-2"
      >
        <div className="min-w-0">
          <h5 className={`text-sm font-bold uppercase tracking-wide ${tituloClassName}`}>{titulo}</h5>
          {resumen && !abierto ? (
            <p className="mt-0.5 text-xs font-normal normal-case text-gray-500">{resumen}</p>
          ) : null}
        </div>
        <ChevronIcon open={abierto} className={chevronColor} />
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
          <div className="space-y-4 border-t border-gray-100 px-4 pb-4 pt-3">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function ExpedienteDocumentacionTab({
  value,
  onChange,
  disabled = false,
  isSaving = false,
}: Props) {
  const [informesAbierto, setInformesAbierto] = useState(false);
  const [consentimientosAbierto, setConsentimientosAbierto] = useState(false);

  const patch = <K extends keyof ExpedienteTerapeutico>(
    key: K,
    partial: Partial<ExpedienteTerapeutico[K]>
  ) => {
    onChange({
      ...value,
      [key]: { ...(value[key] as object), ...partial },
    });
  };

  const todosConsentimientos = consentimientosCompletos(value);
  const informesConTexto = (['inicial', 'progreso', 'final'] as const).filter((k) =>
    value.informes[k].trim()
  ).length;

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-lg font-bold text-gray-900">Informes y consentimientos</h4>
        <p className="text-sm text-gray-500 mt-1">
          Secciones 11 y 12. Los tres consentimientos deben estar marcados para descargar el
          expediente completo.
        </p>
      </div>

      <SeccionAcordeon
        titulo="11. Informes"
        resumen={
          informesConTexto > 0
            ? `${informesConTexto} informe(s) con texto`
            : 'Sin informes registrados'
        }
        abierto={informesAbierto}
        onToggle={() => setInformesAbierto((v) => !v)}
        bordeCerrado="border-violet-100"
        bordeAbierto="border-violet-200 shadow-md shadow-violet-100/30"
        chevronColor={informesAbierto ? 'text-violet-700' : 'text-violet-400'}
        tituloClassName="text-violet-900"
      >
        {(
          [
            ['inicial', 'Informe inicial'],
            ['progreso', 'Informe de progreso'],
            ['final', 'Informe final / cierre'],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} label={label}>
            <textarea
              className={`${inputClass} min-h-[72px]`}
              disabled={disabled || isSaving}
              value={value.informes[key]}
              onChange={(e) => patch('informes', { [key]: e.target.value })}
            />
          </Field>
        ))}
      </SeccionAcordeon>

      <SeccionAcordeon
        titulo="12. Consentimientos *"
        resumen={
          todosConsentimientos ? 'Consentimientos completos' : 'Pendiente: marcar los tres ítems'
        }
        abierto={consentimientosAbierto}
        onToggle={() => setConsentimientosAbierto((v) => !v)}
        bordeCerrado="border-amber-100"
        bordeAbierto="border-amber-200 shadow-md shadow-amber-100/30"
        chevronColor={consentimientosAbierto ? 'text-amber-800' : 'text-amber-500'}
        tituloClassName="text-amber-900"
      >
        <div className="space-y-2">
          {(
            [
              ['informado', 'Consentimiento informado *'],
              ['usoDatos', 'Uso de datos personales *'],
              ['autorizacionIntervencion', 'Autorización de intervención *'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                disabled={disabled || isSaving}
                checked={value.consentimientos[key]}
                onChange={(e) => patch('consentimientos', { [key]: e.target.checked })}
                className="rounded border-gray-300 text-green-600 focus:ring-green-500"
              />
              {label}
            </label>
          ))}
        </div>
        <Field label="Notas">
          <textarea
            className={`${inputClass} min-h-[56px]`}
            disabled={disabled || isSaving}
            value={value.consentimientos.notas}
            onChange={(e) => patch('consentimientos', { notas: e.target.value })}
          />
        </Field>
        {todosConsentimientos ? (
          <p className="text-xs text-green-800 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
            Consentimientos completos para esta atención.
          </p>
        ) : (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            Marque los tres casilleros para validar la atención.
          </p>
        )}
      </SeccionAcordeon>
    </div>
  );
}
