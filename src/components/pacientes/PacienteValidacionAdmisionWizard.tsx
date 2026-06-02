'use client';

import type { ChangeEvent } from 'react';
import dynamic from 'next/dynamic';
import { AnimatedTabPanel } from '@/components/ui/AnimatedTabPanel';
import {
  usePacienteValidacionAdmision,
  type PacienteAdmisionCompletado,
} from '@/hooks/usePacienteValidacionAdmision';
import { ApoderadoPacienteFields } from '@/components/pacientes/ApoderadoPacienteFields';
import { FechaInput } from '@/components/ui/FechaInput';
import { obtenerFechaPeruHoy } from '@/lib/fechaPeru';
import { esCodigoDni, etiquetaTipoDocumento } from '@/lib/tipoDocumento';

const AddressMapPicker = dynamic(() => import('@/components/pacientes/AddressMapPicker'), {
  ssr: false,
  loading: () => (
    <div className="h-[220px] w-full rounded-xl bg-gray-100 animate-pulse flex items-center justify-center text-sm text-gray-500">
      Cargando mapa…
    </div>
  ),
});

type Props = {
  onCompletado: (data: PacienteAdmisionCompletado) => void;
  onCancelar?: () => void;
  /** Si true, al finalizar solo cierra; si false, muestra botón para ir a historia clínica. */
  mostrarContinuarHistoria?: boolean;
};

export function PacienteValidacionAdmisionWizard({
  onCompletado,
  onCancelar,
  mostrarContinuarHistoria = true,
}: Props) {
  const w = usePacienteValidacionAdmision();

  const tabButtonClass = (tab: 'validacion' | 'admision') =>
    `px-5 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${
      w.activeTab === tab
        ? 'bg-green-600 text-white shadow-sm'
        : 'text-gray-600 hover:bg-green-50 hover:text-green-700'
    }`;

  const selectTipoDocumento = () => (
    <select
      name="tipoDocumentoId"
      value={w.formData.tipoDocumentoId}
      onChange={w.handleChange}
      disabled={w.cargandoTipos || w.tiposDocumento.length === 0}
      className="bg-transparent border-none py-2.5 pl-3 pr-8 text-sm text-gray-700 focus:ring-0 cursor-pointer min-w-[7rem]"
    >
      {w.tiposDocumento.length === 0 ? (
        <option value={w.formData.tipoDocumentoId}>DNI</option>
      ) : (
        w.tiposDocumento.map((t) => (
          <option key={t.id} value={t.id}>
            {t.codigo}
          </option>
        ))
      )}
    </select>
  );

  const handleFinalizar = async () => {
    const data = await w.finalizarAdmision();
    if (data) onCompletado(data);
  };

  const progress = w.activeTab === 'validacion' ? 50 : 100;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-green-100 bg-white p-2 shadow-sm">
        <button type="button" onClick={() => w.navigateToTab('validacion')} className={tabButtonClass('validacion')}>
          Validación
        </button>
        <button
          type="button"
          onClick={() => w.navigateToTab('admision')}
          disabled={!w.resumenValidacion}
          className={`${tabButtonClass('admision')} disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          Admisión
        </button>
      </div>
      <div className="rounded-full bg-gray-100 p-0.5">
        <div
          className="h-1.5 rounded-full bg-gradient-to-r from-green-500 to-teal-400 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <form
        id="pacienteAdmisionForm"
        onSubmit={(e) => e.preventDefault()}
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 md:p-7 space-y-6 [&_label]:text-sm [&_label]:font-medium [&_label]:text-gray-700"
      >
        {w.activeTab === 'validacion' && (
          <AnimatedTabPanel panelKey="validacion" direction="forward" className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-gray-800 border-b pb-2">Validación de paciente</h3>
              <p className="text-sm text-gray-500 mt-1">
                Busque por documento. Si existe, se cargan sus datos; si no, complete la admisión.
              </p>
            </div>
            <div className="max-w-md">
              <label className="block mb-1">
                Documento de identidad
                {w.cargandoTipos ? (
                  <span className="ml-2 text-xs font-normal text-gray-400">(cargando…)</span>
                ) : null}
              </label>
              <div className="flex rounded-xl border border-gray-200 overflow-hidden focus-within:ring-2 focus-within:ring-green-500/30">
                {selectTipoDocumento()}
                <div className="w-px bg-gray-200" />
                <input
                  required
                  name="dni"
                  value={w.formData.dni}
                  onChange={w.handleChange}
                  placeholder={esCodigoDni(w.formData.tipoDocumento) ? '8 dígitos' : 'Número'}
                  className="w-full border-none py-2.5 px-3 text-sm focus:ring-0"
                  maxLength={esCodigoDni(w.formData.tipoDocumento) ? 8 : 20}
                />
              </div>
            </div>

            {w.resumenValidacion === 'encontrado' &&
              (w.formData.nombrePaciente.trim() || w.formData.apellidoPaterno.trim()) && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 max-w-2xl">
                  <p className="font-semibold mb-2">Paciente encontrado</p>
                  <p>
                    {w.formData.nombrePaciente} {w.formData.apellidoPaterno} {w.formData.apellidoMaterno} ·{' '}
                    {w.formData.tipoDocumento} {w.formData.dni}
                  </p>
                </div>
              )}

            {w.resumenValidacion === 'nuevo' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 max-w-2xl">
                <strong>Paciente nuevo.</strong> Complete los datos en la pestaña Admisión.
              </div>
            )}

            {w.validacionError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 max-w-2xl whitespace-pre-line">
                {w.validacionError}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => void w.handleValidar()}
                disabled={w.isValidando}
                className="bg-green-600 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-green-700 disabled:opacity-60"
              >
                {w.isValidando ? 'Consultando BD...' : 'Validar y continuar'}
              </button>
              {onCancelar ? (
                <button
                  type="button"
                  onClick={onCancelar}
                  className="px-4 py-2.5 rounded-xl text-sm border border-gray-200 text-gray-600 hover:bg-gray-50"
                >
                  Cancelar
                </button>
              ) : null}
            </div>
          </AnimatedTabPanel>
        )}

        {w.activeTab === 'admision' && (
          <AnimatedTabPanel panelKey="admision" direction="forward" className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-gray-800 border-b pb-2">Datos del paciente (Admisión)</h3>
              {w.isAdmisionBloqueada && w.resumenValidacion === 'encontrado' && (
                <p className="text-sm text-emerald-800 mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
                  Paciente encontrado. Los datos son de solo lectura.
                </p>
              )}
              {w.resumenValidacion === 'nuevo' && !w.isAdmisionBloqueada && (
                <p className="text-sm text-amber-800 mt-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                  Paciente nuevo: complete los campos y guarde al finalizar.
                </p>
              )}
            </div>

            <fieldset
              disabled={w.isAdmisionBloqueada}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 disabled:opacity-80"
            >
              <label className="block space-y-1">
                Nombres *
                <input
                  required
                  name="nombrePaciente"
                  value={w.formData.nombrePaciente}
                  onChange={w.handleChange}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block space-y-1">
                Ape. paterno *
                <input
                  required
                  name="apellidoPaterno"
                  value={w.formData.apellidoPaterno}
                  onChange={w.handleChange}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block space-y-1">
                Ape. materno
                <input
                  name="apellidoMaterno"
                  value={w.formData.apellidoMaterno}
                  onChange={w.handleChange}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block space-y-1 md:col-span-2">
                Documento *
                <div className="flex rounded-xl border border-gray-200 overflow-hidden">
                  {selectTipoDocumento()}
                  <div className="w-px bg-gray-200" />
                  <input
                    required
                    name="dni"
                    value={w.formData.dni}
                    onChange={w.handleChange}
                    className="w-full border-none py-2.5 px-3 text-sm focus:ring-0"
                    title={etiquetaTipoDocumento(w.tiposDocumento, w.formData.tipoDocumento)}
                  />
                </div>
              </label>
              <label className="block space-y-1">
                Género *
                <select
                  required
                  name="genero"
                  value={w.formData.genero}
                  onChange={w.handleChange}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                >
                  <option value="" disabled>
                    Seleccione
                  </option>
                  <option value="Femenino">Femenino</option>
                  <option value="Masculino">Masculino</option>
                </select>
              </label>
              <label className="block space-y-1">
                Fecha de nacimiento
                <FechaInput
                  name="fechaNacimiento"
                  value={w.formData.fechaNacimiento}
                  onChange={(fechaNacimiento) =>
                    w.handleChange({
                      target: { name: 'fechaNacimiento', value: fechaNacimiento },
                    } as ChangeEvent<HTMLInputElement>)
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block space-y-1">
                Edad (automática)
                <input
                  readOnly
                  name="edad"
                  value={w.formData.edad}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-gray-100"
                />
              </label>
              <label className="block space-y-1">
                Teléfono
                <input
                  type="tel"
                  name="telefono"
                  value={w.formData.telefono}
                  onChange={w.handleChange}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block space-y-1">
                E-mail
                <input
                  type="email"
                  name="email"
                  value={w.formData.email}
                  onChange={w.handleChange}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                />
              </label>
              <div className="md:col-span-2 lg:col-span-3">
                <AddressMapPicker
                  disabled={w.isAdmisionBloqueada}
                  value={{
                    direccion: w.formData.direccion,
                    lat: w.formData.direccionLat,
                    lng: w.formData.direccionLng,
                  }}
                  onChange={(next) =>
                    w.setFormData((prev) => ({
                      ...prev,
                      direccion: next.direccion,
                      direccionLat: next.lat,
                      direccionLng: next.lng,
                    }))
                  }
                />
              </div>
              <label className="block space-y-1">
                Fecha de admisión
                <div className="flex gap-2">
                  <FechaInput
                    name="fechaAdmision"
                    value={w.formData.fechaAdmision}
                    onChange={(fechaAdmision) =>
                      w.handleChange({
                        target: { name: 'fechaAdmision', value: fechaAdmision },
                      } as ChangeEvent<HTMLInputElement>)
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      w.setFormData((prev) => ({ ...prev, fechaAdmision: obtenerFechaPeruHoy() }))
                    }
                    className="shrink-0 rounded-xl border border-green-600 px-3 py-2 text-sm font-semibold text-green-700 hover:bg-green-50"
                  >
                    Hoy
                  </button>
                </div>
              </label>
            </fieldset>

            <ApoderadoPacienteFields
              apoderadoNombre={w.formData.apoderadoNombre}
              apoderadoParentesco={w.formData.apoderadoParentesco}
              celularEmergencia={w.formData.celularEmergencia}
              onChange={w.patchApoderado}
              onContactoMetaChange={w.setApoderadoContactoMeta}
            />

            {w.saveError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 whitespace-pre-line">
                {w.saveError}
              </div>
            ) : null}

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => w.navigateToTab('validacion')}
                className="text-sm text-gray-600 hover:text-green-700 font-medium"
              >
                Anterior: Validación
              </button>
              <div className="flex flex-wrap gap-2">
                {onCancelar ? (
                  <button
                    type="button"
                    onClick={onCancelar}
                    disabled={w.isSaving}
                    className="px-4 py-2.5 rounded-xl text-sm border border-gray-200 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleFinalizar()}
                  disabled={w.isSaving}
                  className="bg-green-600 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-green-700 disabled:opacity-60"
                >
                  {w.isSaving
                    ? 'Guardando...'
                    : mostrarContinuarHistoria
                      ? 'Guardar y continuar a historia clínica'
                      : 'Guardar paciente'}
                </button>
              </div>
            </div>
          </AnimatedTabPanel>
        )}
      </form>
    </div>
  );
}
