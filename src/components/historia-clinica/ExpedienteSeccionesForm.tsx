'use client';

import type { ReactNode } from 'react';
import { DiagnosticoRichTextFields } from '@/components/historia-clinica/DiagnosticoRichTextFields';
import PlanIntervencionTerapiaFields from '@/components/historia-clinica/PlanIntervencionTerapiaFields';
import { ResumenAdmisionPacientePanel } from '@/components/historia-clinica/ResumenAdmisionPacientePanel';
import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';
import type { ResumenAdmisionPaciente } from '@/lib/resumenAdmisionPaciente';
import { MODULOS_EXPEDIENTE } from '@/lib/expedienteTerapeutico';
import { EXPEDIENTE_DESCRIPCION } from '@/lib/terminologiaMoliRie';
import type { UbicacionPaciente } from '@/lib/ubicacionPaciente';

type Props = {
  value: ExpedienteTerapeutico;
  onChange: (next: ExpedienteTerapeutico) => void;
  ubicacionNino?: UbicacionPaciente;
  resumenAdmision?: ResumenAdmisionPaciente;
  disabled?: boolean;
  /** Secciones a ocultar (p. ej. evolución se llena por sesiones). */
  ocultar?: string[];
};

const inputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

const labelClass = 'block text-sm font-semibold text-gray-700 mb-1';

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

function Section({
  num,
  title,
  children,
}: {
  num: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-2xl border border-gray-100 bg-white shadow-sm open:ring-1 open:ring-green-200/60">
      <summary className="cursor-pointer list-none px-4 py-3 flex items-center gap-3 font-semibold text-gray-800 hover:bg-green-50/50 rounded-2xl">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 text-sm font-bold text-green-800">
          {num}
        </span>
        <span className="flex-1">{title}</span>
        <span className="text-gray-400 group-open:rotate-180 transition-transform">▾</span>
      </summary>
      <div className="px-4 pb-4 pt-1 space-y-3 border-t border-gray-50">{children}</div>
    </details>
  );
}

export function ExpedienteSeccionesForm({
  value,
  onChange,
  ubicacionNino,
  resumenAdmision,
  disabled = false,
  ocultar = [],
}: Props) {
  const patch = <K extends keyof ExpedienteTerapeutico>(
    key: K,
    partial: Partial<ExpedienteTerapeutico[K]>
  ) => {
    onChange({
      ...value,
      [key]: { ...(value[key] as object), ...partial },
    });
  };

  const oculta = new Set(ocultar);

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">
        {EXPEDIENTE_DESCRIPCION} Cinco módulos clínicos; informes y consentimientos en el menú lateral.
      </p>

      {!oculta.has('datosGenerales') && (
        <Section num={1} title="Datos generales del paciente">
          <ResumenAdmisionPacientePanel
            resumen={
              resumenAdmision ?? {
                nombrePaciente: '',
                apellidoPaterno: '',
                apellidoMaterno: '',
                tipoDocumento: '',
                dni: '',
                genero: '',
                fechaNacimiento: '',
                edad: '',
                telefono: '',
                email: '',
                fechaAdmision: '',
                apoderadoNombre: value.datosGenerales.apoderadoNombre,
                apoderadoParentesco: value.datosGenerales.apoderadoParentesco,
                celularEmergencia: value.datosGenerales.celularEmergencia,
              }
            }
            ubicacion={
              ubicacionNino ?? {
                direccion: value.datosGenerales.distrito,
                lat: '',
                lng: '',
              }
            }
          />
        </Section>
      )}

      {!oculta.has('motivoConsulta') && (
        <Section num={2} title="Motivo de consulta">
          <Field label="¿Por qué acude el paciente?">
            <textarea
              className={`${inputClass} min-h-[88px]`}
              disabled={disabled}
              value={value.motivoConsulta.descripcion}
              onChange={(e) => patch('motivoConsulta', { descripcion: e.target.value })}
            />
          </Field>
          <Field label="Quién refiere (padres, colegio, médico, etc.)">
            <input
              className={inputClass}
              disabled={disabled}
              value={value.motivoConsulta.quienRefiere}
              onChange={(e) => patch('motivoConsulta', { quienRefiere: e.target.value })}
            />
          </Field>
        </Section>
      )}

      {!oculta.has('antecedentes') && (
        <Section num={3} title="Antecedentes">
          <Field label="Prenatales (embarazo, controles, complicaciones)">
            <textarea
              className={`${inputClass} min-h-[72px]`}
              disabled={disabled}
              value={value.antecedentes.prenatales}
              onChange={(e) => patch('antecedentes', { prenatales: e.target.value })}
            />
          </Field>
          <Field label="Perinatales (parto, prematuridad, peso al nacer)">
            <textarea
              className={`${inputClass} min-h-[72px]`}
              disabled={disabled}
              value={value.antecedentes.perinatales}
              onChange={(e) => patch('antecedentes', { perinatales: e.target.value })}
            />
          </Field>
          <Field label="Postnatales (enfermedades, hospitalizaciones)">
            <textarea
              className={`${inputClass} min-h-[72px]`}
              disabled={disabled}
              value={value.antecedentes.postnatales}
              onChange={(e) => patch('antecedentes', { postnatales: e.target.value })}
            />
          </Field>
        </Section>
      )}

      {!oculta.has('desarrolloEvolutivo') && (
        <Section num={4} title="Desarrollo evolutivo">
          <div className="grid sm:grid-cols-2 gap-3">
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
              <Field key={key} label={label}>
                <input
                  className={inputClass}
                  disabled={disabled}
                  value={value.desarrolloEvolutivo[key]}
                  onChange={(e) => patch('desarrolloEvolutivo', { [key]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          <Field label="Notas">
            <textarea
              className={`${inputClass} min-h-[64px]`}
              disabled={disabled}
              value={value.desarrolloEvolutivo.notas}
              onChange={(e) => patch('desarrolloEvolutivo', { notas: e.target.value })}
            />
          </Field>
        </Section>
      )}

      {!oculta.has('areaFamiliarSocial') && (
        <Section num={5} title="Área familiar y social">
          {(
            [
              ['composicionFamiliar', 'Composición familiar'],
              ['dinamicaFamiliar', 'Dinámica familiar'],
              ['relacionPadres', 'Relación con padres'],
              ['escolaridad', 'Escolaridad'],
              ['conducta', 'Conducta en casa / colegio'],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label}>
              <textarea
                className={`${inputClass} min-h-[56px]`}
                disabled={disabled}
                value={value.areaFamiliarSocial[key]}
                onChange={(e) => patch('areaFamiliarSocial', { [key]: e.target.value })}
              />
            </Field>
          ))}
        </Section>
      )}

      {!oculta.has('evaluacionClinica') && (
        <Section num={6} title="Evaluación clínica">
          <div className="grid sm:grid-cols-2 gap-3">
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
              <Field key={key} label={label}>
                <textarea
                  className={`${inputClass} min-h-[56px]`}
                  disabled={disabled}
                  value={value.evaluacionClinica[key]}
                  onChange={(e) => patch('evaluacionClinica', { [key]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          <Field label="Observación clínica">
            <textarea
              className={`${inputClass} min-h-[72px]`}
              disabled={disabled}
              value={value.evaluacionClinica.observacion}
              onChange={(e) => patch('evaluacionClinica', { observacion: e.target.value })}
            />
          </Field>
          <Field label="Pruebas aplicadas">
            <textarea
              className={`${inputClass} min-h-[56px]`}
              disabled={disabled}
              value={value.evaluacionClinica.pruebasAplicadas}
              onChange={(e) => patch('evaluacionClinica', { pruebasAplicadas: e.target.value })}
            />
          </Field>
        </Section>
      )}

      {!oculta.has('diagnostico') && (
        <Section num={8} title="Diagnóstico">
          {!oculta.has('resultadosEvaluacion') ? (
            <div className="space-y-3 pb-3 border-b border-gray-100">
              <h5 className="text-sm font-bold text-emerald-900">Resultados de evaluación</h5>
              <Field label="Resultados cuantitativos (puntajes)">
                <textarea
                  className={`${inputClass} min-h-[72px]`}
                  disabled={disabled}
                  value={value.resultadosEvaluacion.puntajes}
                  onChange={(e) => patch('resultadosEvaluacion', { puntajes: e.target.value })}
                />
              </Field>
              <Field label="Interpretación clínica">
                <textarea
                  className={`${inputClass} min-h-[72px]`}
                  disabled={disabled}
                  value={value.resultadosEvaluacion.interpretacion}
                  onChange={(e) =>
                    patch('resultadosEvaluacion', { interpretacion: e.target.value })
                  }
                />
              </Field>
            </div>
          ) : null}
          <DiagnosticoRichTextFields
            value={value.diagnostico}
            onChange={(p) => patch('diagnostico', p)}
            disabled={disabled}
          />
          <Field label="Código CIE-11">
            <input
              className={inputClass}
              disabled={disabled}
              value={value.diagnostico.codigoCieDsm}
              onChange={(e) => patch('diagnostico', { codigoCieDsm: e.target.value })}
              placeholder="Código OMS (ej. 6A70)"
            />
          </Field>
        </Section>
      )}

      {!oculta.has('planIntervencion') && (
        <Section num={9} title="Plan de intervención">
          <PlanIntervencionTerapiaFields
            value={value.planIntervencion}
            onChange={(p) => patch('planIntervencion', p)}
            disabled={disabled}
            inputClass={inputClass}
          />
        </Section>
      )}

      {!oculta.has('evolucion') && (
        <Section num={10} title="Evolución">
          <p className="text-sm text-gray-500 italic">
            El registro por sesión (fecha, actividad, respuesta del paciente) se completa en cada
            seguimiento clínico. Aquí se visualiza el consolidado en el detalle del expediente.
          </p>
        </Section>
      )}

      {!oculta.has('informes') && (
        <Section num={11} title="Informes">
          {(
            [
              ['inicial', 'Informe inicial'],
              ['progreso', 'Informe de progreso'],
              ['final', 'Informe final / cierre'],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label}>
              <textarea
                className={`${inputClass} min-h-[64px]`}
                disabled={disabled}
                value={value.informes[key]}
                onChange={(e) => patch('informes', { [key]: e.target.value })}
              />
            </Field>
          ))}
        </Section>
      )}

      {!oculta.has('consentimientos') && (
        <Section num={12} title="Consentimientos">
          <div className="space-y-2">
            {(
              [
                ['informado', 'Consentimiento informado'],
                ['usoDatos', 'Uso de datos personales'],
                ['autorizacionIntervencion', 'Autorización de intervención'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  disabled={disabled}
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
              disabled={disabled}
              value={value.consentimientos.notas}
              onChange={(e) => patch('consentimientos', { notas: e.target.value })}
            />
          </Field>
        </Section>
      )}

      <p className="text-xs text-gray-400">
        Módulos: {MODULOS_EXPEDIENTE.map((m) => m.label).join(' · ')}
      </p>
    </div>
  );
}
