'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DiagnosticoRichTextFields } from '@/components/historia-clinica/DiagnosticoRichTextFields';
import { ExpedienteAcordeonGrupo } from '@/components/historia-clinica/ExpedienteAcordeonItem';
import { DiagnosticoCie10Combobox } from '@/components/ui/DiagnosticoCie10Combobox';
import { AnimatedTabPanel, type TabMotionDirection } from '@/components/ui/AnimatedTabPanel';
import type {
  ExpedienteTerapeutico,
  ModuloExpedienteKey,
  SeccionExpedienteKey,
} from '@/lib/expedienteTerapeutico';
import {
  etiquetaSeccion,
  seccionesDelModulo,
} from '@/lib/expedienteTerapeutico';
import { EXPEDIENTE_DESCRIPCION } from '@/lib/terminologiaMoliRie';
import PlanIntervencionTerapiaFields from '@/components/historia-clinica/PlanIntervencionTerapiaFields';
import {
  PASOS_WIZARD,
  validarModuloWizard,
  type ResultadoGuardarModulo,
} from '@/lib/expedienteWizard';
import type { UbicacionPaciente } from '@/lib/ubicacionPaciente';
import { ResumenAdmisionPacientePanel } from '@/components/historia-clinica/ResumenAdmisionPacientePanel';
import {
  resumenDesdeHistoriaYExpediente,
  type ResumenAdmisionPaciente,
} from '@/lib/resumenAdmisionPaciente';
import type { HistoriaClinica } from '@/store/useHistoriasStore';

type Props = {
  value: ExpedienteTerapeutico;
  onChange: (next: ExpedienteTerapeutico) => void;
  cieCodigo: string;
  cieNombre: string;
  onCieChange: (codigo: string, nombre: string) => void;
  historiaResumen: HistoriaClinica;
  /** Dirección y coordenadas del niño (registro en Pacientes). */
  ubicacionNino?: UbicacionPaciente;
  /** Paciente y apoderado desde admisión (solo lectura en módulo 1). */
  resumenAdmision?: ResumenAdmisionPaciente;
  onCompletar: () => void;
  /** Persiste el módulo actual antes de avanzar o al finalizar. */
  onGuardarModulo?: (
    modulo: ModuloExpedienteKey,
    info: { num: number; label: string }
  ) => Promise<ResultadoGuardarModulo>;
  disabled?: boolean;
  isSaving?: boolean;
};

const inputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';
const inputClassCompact =
  'w-full text-sm rounded-xl border border-gray-200 py-1.5 px-2.5 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

function Field({
  label,
  children,
  inline = false,
}: {
  label: string;
  children: ReactNode;
  inline?: boolean;
}) {
  return (
    <div className={inline ? 'md:grid md:grid-cols-[240px_minmax(0,1fr)] md:gap-2 md:items-start' : ''}>
      <label
        className={`block text-sm font-semibold text-gray-700 ${inline ? 'mb-1 md:mb-0 md:pt-1' : 'mb-1'}`}
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function SubBloque({ title, children }: { title: string; children: ReactNode }) {
  if (!title) return <>{children}</>;
  return (
    <div className="space-y-2 pb-3 border-b border-gray-100 last:border-0 last:pb-0">
      <h5 className="text-sm font-bold text-emerald-900">{title}</h5>
      {children}
    </div>
  );
}

function SeccionContenido({
  pasoKey,
  value,
  onChange,
  cieCodigo,
  cieNombre,
  onCieChange,
  historiaResumen,
  ubicacionNino,
  resumenAdmision,
  disabled,
  compact = false,
}: {
  pasoKey: SeccionExpedienteKey;
  value: ExpedienteTerapeutico;
  onChange: (next: ExpedienteTerapeutico) => void;
  cieCodigo: string;
  cieNombre: string;
  onCieChange: (codigo: string, nombre: string) => void;
  historiaResumen: HistoriaClinica;
  ubicacionNino?: UbicacionPaciente;
  resumenAdmision?: ResumenAdmisionPaciente;
  disabled: boolean;
  compact?: boolean;
}) {
  const patch = <K extends keyof ExpedienteTerapeutico>(
    key: K,
    partial: Partial<ExpedienteTerapeutico[K]>
  ) => {
    onChange({
      ...value,
      [key]: { ...(value[key] as object), ...partial },
    });
  };
  const stackClass = compact ? 'space-y-2' : 'space-y-3';
  const gridGapClass = compact ? 'gap-2' : 'gap-3';
  const h = (normal: string, compactH: string) => (compact ? compactH : normal);
  const controlClass = compact ? inputClassCompact : inputClass;
  const denseClass = compact ? '[&_label]:mb-0.5 [&_label]:text-xs' : '';
  const fieldInline = compact;

  switch (pasoKey) {
    case 'datosGenerales': {
      const ubicacion =
        ubicacionNino ??
        ({
          direccion: value.datosGenerales.distrito,
          lat: '',
          lng: '',
        } satisfies UbicacionPaciente);
      return (
        <ResumenAdmisionPacientePanel
          resumen={resumenAdmision ?? resumenDesdeHistoriaYExpediente(historiaResumen, value)}
          ubicacion={ubicacion}
        />
      );
    }
    case 'motivoConsulta':
      return (
        <div className={`${stackClass} ${denseClass}`}>
          <Field label="¿Por qué acude el paciente? *" inline={fieldInline}>
            <textarea
              className={`${controlClass} ${h('min-h-[100px]', 'min-h-[64px]')} `}
              disabled={disabled}
              value={value.motivoConsulta.descripcion}
              onChange={(e) => patch('motivoConsulta', { descripcion: e.target.value })}
              placeholder="Descripción breve del problema o demanda terapéutica…"
            />
          </Field>
          <Field label="Quién refiere (padres, colegio, médico, etc.)" inline={fieldInline}>
            <input
              className={controlClass}
              disabled={disabled}
              value={value.motivoConsulta.quienRefiere}
              onChange={(e) => patch('motivoConsulta', { quienRefiere: e.target.value })}
            />
          </Field>
        </div>
      );
    case 'antecedentes':
      return (
        <div className={`${stackClass} ${denseClass}`}>
          {(
            [
              ['prenatales', 'Prenatales (embarazo, controles, complicaciones)'],
              ['perinatales', 'Perinatales (parto, prematuridad, peso al nacer)'],
              ['postnatales', 'Postnatales (enfermedades, hospitalizaciones)'],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label} inline={fieldInline}>
              <textarea
                className={`${controlClass} ${h('min-h-[72px]', 'min-h-[46px]')}`}
                disabled={disabled}
                value={value.antecedentes[key]}
                onChange={(e) => patch('antecedentes', { [key]: e.target.value })}
              />
            </Field>
          ))}
        </div>
      );
    case 'desarrolloEvolutivo':
      return (
        <div className={`${stackClass} ${denseClass}`}>
          <div className={`grid sm:grid-cols-2 ${gridGapClass}`}>
            {(
              [
                ['controlCefalico', 'Control cefálico'],
                ['sedestacion', 'Sedestación'],
                ['gateo', 'Gateo'],
                ['marcha', 'Marcha'],
                ['lenguajeInicial', 'Lenguaje inicial'],
                ['controlEsfinteres', 'Control de esfínteres'],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label} inline={fieldInline}>
                <input
                  className={controlClass}
                  disabled={disabled}
                  value={value.desarrolloEvolutivo[key]}
                  onChange={(e) => patch('desarrolloEvolutivo', { [key]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          <Field label="Notas" inline={fieldInline}>
            <textarea
              className={`${controlClass} ${h('min-h-[64px]', 'min-h-[44px]')}`}
              disabled={disabled}
              value={value.desarrolloEvolutivo.notas}
              onChange={(e) => patch('desarrolloEvolutivo', { notas: e.target.value })}
            />
          </Field>
        </div>
      );
    case 'areaFamiliarSocial':
      return (
        <div className={`${stackClass} ${denseClass}`}>
          {(
            [
              ['composicionFamiliar', 'Composición familiar'],
              ['dinamicaFamiliar', 'Dinámica familiar'],
              ['relacionPadres', 'Relación con padres'],
              ['escolaridad', 'Escolaridad'],
              ['conducta', 'Conducta en casa / colegio'],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label} inline={fieldInline}>
              <textarea
                className={`${controlClass} ${h('min-h-[56px]', 'min-h-[42px]')}`}
                disabled={disabled}
                value={value.areaFamiliarSocial[key]}
                onChange={(e) => patch('areaFamiliarSocial', { [key]: e.target.value })}
              />
            </Field>
          ))}
        </div>
      );
    case 'evaluacionClinica':
      return (
        <div className={`${stackClass} ${denseClass}`}>
          <div className={`grid sm:grid-cols-2 ${gridGapClass}`}>
            {(
              [
                ['lenguaje', 'Lenguaje'],
                ['cognitivo', 'Cognitivo'],
                ['conductual', 'Conductual'],
                ['emocional', 'Emocional'],
                ['sensorial', 'Sensorial'],
                ['motor', 'Motor'],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label} inline={fieldInline}>
                <textarea
                  className={`${controlClass} ${h('min-h-[56px]', 'min-h-[42px]')}`}
                  disabled={disabled}
                  value={value.evaluacionClinica[key]}
                  onChange={(e) => patch('evaluacionClinica', { [key]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          <Field label="Observación clínica" inline={fieldInline}>
            <textarea
              className={`${controlClass} ${h('min-h-[72px]', 'min-h-[46px]')}`}
              disabled={disabled}
              value={value.evaluacionClinica.observacion}
              onChange={(e) => patch('evaluacionClinica', { observacion: e.target.value })}
            />
          </Field>
          <Field label="Pruebas aplicadas" inline={fieldInline}>
            <textarea
              className={`${controlClass} ${h('min-h-[56px]', 'min-h-[42px]')}`}
              disabled={disabled}
              value={value.evaluacionClinica.pruebasAplicadas}
              onChange={(e) => patch('evaluacionClinica', { pruebasAplicadas: e.target.value })}
            />
          </Field>
        </div>
      );
    case 'resultadosEvaluacion':
      return (
        <div className={`${stackClass} ${denseClass}`}>
          <Field label="Resultados cuantitativos (puntajes)" inline={fieldInline}>
            <textarea
              className={`${controlClass} ${h('min-h-[72px]', 'min-h-[46px]')}`}
              disabled={disabled}
              value={value.resultadosEvaluacion.puntajes}
              onChange={(e) => patch('resultadosEvaluacion', { puntajes: e.target.value })}
            />
          </Field>
          <Field label="Interpretación clínica" inline={fieldInline}>
            <textarea
              className={`${controlClass} ${h('min-h-[72px]', 'min-h-[46px]')}`}
              disabled={disabled}
              value={value.resultadosEvaluacion.interpretacion}
              onChange={(e) => patch('resultadosEvaluacion', { interpretacion: e.target.value })}
            />
          </Field>
        </div>
      );
    case 'diagnostico':
      return (
        <div className="relative z-10 space-y-4 pb-4">
          <DiagnosticoRichTextFields
            value={value.diagnostico}
            onChange={(p) => patch('diagnostico', p)}
            disabled={disabled}
          />
          <DiagnosticoCie10Combobox
            destino="consulta"
            required
            label="Diagnóstico CIE-11 *"
            disabled={disabled}
            valueCodigo={cieCodigo}
            valueNombre={cieNombre}
            onChange={(codigo, nombre) => {
              onCieChange(codigo, nombre);
              patch('diagnostico', { codigoCieDsm: codigo });
            }}
            inputClassName={inputClass}
          />
        </div>
      );
    case 'planIntervencion':
      return (
        <PlanIntervencionTerapiaFields
          value={value.planIntervencion}
          onChange={(p) => patch('planIntervencion', p)}
          disabled={disabled}
          inputClass={inputClass}
        />
      );
    default:
      return null;
  }
}

function ModuloContenido({
  moduloKey,
  value,
  onChange,
  cieCodigo,
  cieNombre,
  onCieChange,
  historiaResumen,
  ubicacionNino,
  resumenAdmision,
  disabled,
}: {
  moduloKey: ModuloExpedienteKey;
  value: ExpedienteTerapeutico;
  onChange: (next: ExpedienteTerapeutico) => void;
  cieCodigo: string;
  cieNombre: string;
  onCieChange: (codigo: string, nombre: string) => void;
  historiaResumen: HistoriaClinica;
  ubicacionNino?: UbicacionPaciente;
  resumenAdmision?: ResumenAdmisionPaciente;
  disabled: boolean;
}) {
  const secciones = seccionesDelModulo(moduloKey);
  const usaAcordeon =
    moduloKey === 'evaluacionIntegral' || moduloKey === 'diagnostico';

  if (usaAcordeon) {
    return (
      <ExpedienteAcordeonGrupo
        defaultOpenKey={secciones[0] ?? null}
        items={secciones.map((sk) => ({
          key: sk,
          title: etiquetaSeccion(sk),
          content: (
            <SeccionContenido
              pasoKey={sk}
              value={value}
              onChange={onChange}
              cieCodigo={cieCodigo}
              cieNombre={cieNombre}
              onCieChange={onCieChange}
              historiaResumen={historiaResumen}
              ubicacionNino={ubicacionNino}
              resumenAdmision={resumenAdmision}
              disabled={disabled}
              compact={moduloKey === 'evaluacionIntegral'}
            />
          ),
        }))}
      />
    );
  }

  return (
    <div className="space-y-1 scroll-smooth">
      {secciones.map((sk) => (
        <SubBloque key={sk} title={secciones.length > 1 ? etiquetaSeccion(sk) : ''}>
          <SeccionContenido
            pasoKey={sk}
            value={value}
            onChange={onChange}
            cieCodigo={cieCodigo}
            cieNombre={cieNombre}
            onCieChange={onCieChange}
            historiaResumen={historiaResumen}
            ubicacionNino={ubicacionNino}
            resumenAdmision={resumenAdmision}
            disabled={disabled}
            compact={false}
          />
        </SubBloque>
      ))}
    </div>
  );
}

export function ExpedienteWizard({
  value,
  onChange,
  cieCodigo,
  cieNombre,
  onCieChange,
  historiaResumen,
  ubicacionNino,
  resumenAdmision,
  onCompletar,
  onGuardarModulo,
  disabled = false,
  isSaving = false,
}: Props) {
  const [pasoIndex, setPasoIndex] = useState(0);
  const [direction, setDirection] = useState<TabMotionDirection>('forward');
  const [errorPaso, setErrorPaso] = useState('');
  const [guardandoPaso, setGuardandoPaso] = useState(false);

  const paso = PASOS_WIZARD[pasoIndex];
  const total = PASOS_WIZARD.length;
  const esUltimo = pasoIndex >= total - 1;
  const progreso = Math.round(((pasoIndex + 1) / total) * 100);

  const tituloPaso = useMemo(
    () => `${paso.num}. ${paso.label}`,
    [paso.num, paso.label]
  );

  const irA = (next: number, dir: TabMotionDirection) => {
    setDirection(dir);
    setPasoIndex(Math.max(0, Math.min(total - 1, next)));
    setErrorPaso('');
  };

  const ocupado = isSaving || guardandoPaso;

  const handleSiguiente = async () => {
    const err = validarModuloWizard(paso.key, value, { cieCodigo });
    if (err) {
      setErrorPaso(err);
      return;
    }

    if (onGuardarModulo) {
      setGuardandoPaso(true);
      setErrorPaso('');
      try {
        const resultado = await onGuardarModulo(paso.key, {
          num: paso.num,
          label: paso.label,
        });
        if (!resultado.ok) {
          setErrorPaso(resultado.error ?? 'No se pudo guardar este módulo.');
          return;
        }
      } finally {
        setGuardandoPaso(false);
      }
    }

    if (esUltimo) {
      onCompletar();
      return;
    }
    irA(pasoIndex + 1, 'forward');
  };

  return (
    <div className="space-y-5 scroll-smooth">
      <p className="text-sm text-gray-600 leading-relaxed rounded-xl border border-green-100 bg-green-50/50 px-4 py-3">
        {EXPEDIENTE_DESCRIPCION}
      </p>
      <div>
        <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
          <span>
            Módulo <strong className="text-green-800">{pasoIndex + 1}</strong> de {total}
          </span>
          <span>{progreso}%</span>
        </div>
        <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-green-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${progreso}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-green-100 bg-white shadow-sm">
        <div className="rounded-t-2xl border-b border-green-50 bg-gradient-to-r from-green-50/80 to-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-green-700">
            Expediente terapéutico
          </p>
          <h4 className="text-xl font-bold text-gray-900 mt-0.5">{tituloPaso}</h4>
          <p className="text-sm text-gray-500 mt-1">{paso.descripcion}</p>
        </div>

        <div className="p-5 md:p-6 min-h-[280px]">
          <AnimatedTabPanel panelKey={paso.key} direction={direction}>
            <ModuloContenido
              moduloKey={paso.key}
              value={value}
              onChange={onChange}
              cieCodigo={cieCodigo}
              cieNombre={cieNombre}
              onCieChange={onCieChange}
              historiaResumen={historiaResumen}
              ubicacionNino={ubicacionNino}
              resumenAdmision={resumenAdmision}
              disabled={disabled || ocupado}
            />
          </AnimatedTabPanel>
        </div>
      </div>

      {errorPaso ? (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2">
          {errorPaso}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-between gap-3 pt-1">
        <button
          type="button"
          disabled={pasoIndex === 0 || disabled || ocupado}
          onClick={() => irA(pasoIndex - 1, 'back')}
          className="px-5 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
        >
          ← Anterior
        </button>
        <button
          type="button"
          disabled={disabled || ocupado}
          onClick={() => void handleSiguiente()}
          className="px-7 py-2.5 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-60"
        >
          {ocupado
            ? 'Guardando…'
            : esUltimo
              ? 'Guardar expediente e ir a informes y consentimientos →'
              : 'Guardar módulo y continuar →'}
        </button>
      </div>
    </div>
  );
}
