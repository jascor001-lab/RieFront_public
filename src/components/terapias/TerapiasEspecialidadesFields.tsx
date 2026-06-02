'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { PlanHorarioAtencionEditor } from '@/components/historia-clinica/PlanHorarioAtencionEditor';
import { CatalogoCreatableCombobox } from '@/components/ui/CatalogoCreatableCombobox';
import { EspecialidadCombobox } from '@/components/ui/EspecialidadCombobox';
import { MedicoPorEspecialidadSelect } from '@/components/ui/MedicoPorEspecialidadSelect';
import { useEspecialidadesCatalogo } from '@/hooks/useEspecialidadesCatalogo';
import { useTerapiasPorEspecialidad } from '@/hooks/useTerapiasPorEspecialidad';
import {
  agregarEspecialidadLocal,
  agregarTerapiaLocal,
  leerEspecialidadesLocales,
  leerTerapiasLocales,
} from '@/lib/catalogoTerapiaLocal';
import {
  OPCIONES_ESTADO_PROGRAMA_TERAPIA,
  etiquetaEstadoProgramaTerapia,
  normalizarEstadoProgramaTerapia,
} from '@/lib/catalogoProgramaTerapia';
import type { CatalogoMaestroItem } from '@/lib/catalogoTablasMaestras';
import {
  OPCIONES_MODALIDAD_SESION,
  normalizarModalidadSesion,
} from '@/lib/catalogoTablasMaestras';
import { crearEspecialidadEnCatalogo, type EspecialidadItem } from '@/lib/especialidadApi';
import { crearTerapiaEnCatalogo } from '@/lib/terapiaCatalogoApi';
import type { PlanIntervencion } from '@/lib/planIntervencionSync';

export type SubtabTerapiasKey = 'especialidad' | 'terapia' | 'horario';

const inputCompact =
  'w-full text-sm rounded-lg border border-gray-200 py-1.5 px-2.5 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

type Props = {
  seccion: SubtabTerapiasKey;
  value: PlanIntervencion;
  onChange: (patch: Partial<PlanIntervencion>) => void;
  disabled?: boolean;
};

function Field({
  label,
  required,
  children,
  className = '',
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="mb-0.5 block text-xs font-medium text-gray-700 leading-snug">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

function fusionarEspecialidades(
  api: EspecialidadItem[],
  tickLocal: number
): EspecialidadItem[] {
  void tickLocal;
  const seen = new Set(api.map((e) => e.id));
  const extras = leerEspecialidadesLocales()
    .filter((l) => !seen.has(l.id))
    .map(
      (l): EspecialidadItem => ({
        id: l.id,
        nombre: l.nombre,
        codigo: '',
        activo: true,
      })
    );
  return [...api, ...extras];
}

function fusionarTerapias(api: CatalogoMaestroItem[], especialidadId: string, tickLocal: number) {
  void tickLocal;
  const seen = new Set(api.map((t) => t.id));
  const extras = leerTerapiasLocales(especialidadId)
    .filter((l) => !seen.has(l.id))
    .map(
      (l): CatalogoMaestroItem => ({
        id: l.id,
        nombre: l.nombre,
        codigo: '',
        activo: true,
        especialidadId,
      })
    );
  return [...api, ...extras];
}

export function TerapiasEspecialidadesFields({
  seccion,
  value,
  onChange,
  disabled = false,
}: Props) {
  const compact = inputCompact;
  const [tickLocalEsp, setTickLocalEsp] = useState(0);
  const [tickLocalTer, setTickLocalTer] = useState(0);

  const {
    items: especialidadesApi,
    cargando: cargandoEsp,
    error: errorEsp,
    refrescar: refrescarEsp,
  } = useEspecialidadesCatalogo({
    enabled: seccion === 'especialidad' || !!value.especialidadId,
  });

  const especialidadId = value.especialidadId.trim();
  const especialidades = useMemo(
    () => fusionarEspecialidades(especialidadesApi, tickLocalEsp),
    [especialidadesApi, tickLocalEsp]
  );

  const {
    items: terapiasApi,
    cargando: cargandoTerapias,
    error: errorTerapias,
    refrescar: refrescarTerapias,
  } = useTerapiasPorEspecialidad({
    especialidadId,
    enabled: (seccion === 'terapia' || seccion === 'horario') && !!especialidadId,
  });

  const terapias = useMemo(
    () => fusionarTerapias(terapiasApi, especialidadId, tickLocalTer),
    [terapiasApi, especialidadId, tickLocalTer]
  );

  const modalidad = normalizarModalidadSesion(value.modalidad) || 'presencial';
  const estadoPrograma = normalizarEstadoProgramaTerapia(value.estadoPrograma);
  const estadoTerapia = normalizarEstadoProgramaTerapia(value.estadoTerapia ?? 'activo');
  const especialidadInactiva = estadoPrograma === 'inactivo';

  const crearNuevaEspecialidad = async (nombre: string) => {
    const activoCatalogo = estadoPrograma === 'activo';
    try {
      const item = await crearEspecialidadEnCatalogo({ nombre, activo: activoCatalogo });
      await refrescarEsp();
      setTickLocalEsp((t) => t + 1);
      return { id: item.id, nombre: item.nombre };
    } catch {
      const local = agregarEspecialidadLocal(nombre);
      setTickLocalEsp((t) => t + 1);
      return { id: local.id, nombre: local.nombre };
    }
  };

  const crearNuevaTerapia = async (nombre: string) => {
    if (!especialidadId) throw new Error('Seleccione primero la especialidad.');
    const activoTerapia = !especialidadInactiva && estadoTerapia === 'activo';
    try {
      const item = await crearTerapiaEnCatalogo({
        nombre,
        especialidadId,
        activo: activoTerapia,
      });
      await refrescarTerapias();
      setTickLocalTer((t) => t + 1);
      return { id: item.id, nombre: item.nombre };
    } catch {
      const local = agregarTerapiaLocal(nombre, especialidadId);
      setTickLocalTer((t) => t + 1);
      return { id: local.id, nombre: local.nombre };
    }
  };

  if (seccion === 'especialidad') {
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-600">
          Busque o agregue la especialidad y su estado. Si marca <strong>Inactivo</strong>, todos los
          registros con esa especialidad quedan inactivos. Pulse <strong>Generar especialidad</strong>.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <EspecialidadCombobox
              mode="id"
              label="Especialidad"
              required
              disabled={disabled}
              items={especialidades}
              cargando={cargandoEsp}
              usarCatalogoExterno
              errorCatalogo={errorEsp}
              allowCreate
              onCreateNew={crearNuevaEspecialidad}
              valueId={value.especialidadId || ''}
              placeholder="Buscar o escribir especialidad…"
              onChange={(id, nombre) => {
                const item = especialidades.find((e) => e.id === id);
                const espInactivaCatalogo = item && !item.activo;
                onChange({
                  especialidadId: id,
                  especialidadNombre: nombre,
                  terapiaEspecificaId: '',
                  terapiaEspecificaNombre: '',
                  terapeutaId: '',
                  terapeutaNombre: '',
                  ...(espInactivaCatalogo
                    ? { estadoPrograma: 'inactivo', estadoTerapia: 'inactivo' }
                    : {}),
                });
              }}
            />
          </div>
          <Field label="Estado (especialidad)" required className="sm:col-span-4">
            <select
              disabled={disabled}
              value={estadoPrograma}
              onChange={(e) => {
                const estadoPrograma = normalizarEstadoProgramaTerapia(e.target.value);
                onChange(
                  estadoPrograma === 'inactivo'
                    ? { estadoPrograma, estadoTerapia: 'inactivo' }
                    : { estadoPrograma }
                );
              }}
              className={compact}
            >
              {OPCIONES_ESTADO_PROGRAMA_TERAPIA.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {value.especialidadNombre ? (
          <p className="rounded-lg border border-green-100 bg-green-50/60 px-3 py-2 text-sm text-green-900 flex flex-wrap items-center gap-2">
            <span>
              Actual: <strong>{value.especialidadNombre}</strong>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                estadoPrograma === 'activo'
                  ? 'bg-green-200 text-green-900'
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              {etiquetaEstadoProgramaTerapia(estadoPrograma)}
            </span>
          </p>
        ) : null}
      </div>
    );
  }

  if (seccion === 'terapia') {
    const terapiaEstadoValor = especialidadInactiva ? 'inactivo' : estadoTerapia;
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-600">
          Especialidad: <strong>{value.especialidadNombre || '—'}</strong> (
          {etiquetaEstadoProgramaTerapia(estadoPrograma)}). Elija terapia, estado, modalidad y
          terapeuta. Pulse <strong>Generar terapia</strong>.
        </p>
        {especialidadInactiva ? (
          <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            La especialidad está <strong>inactiva</strong> (aplica a todos los registros con esta
            especialidad). La terapia de este programa también quedará inactiva.
          </p>
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <CatalogoCreatableCombobox
              label="Terapia específica"
              required
              disabled={disabled || !especialidadId}
              cargando={cargandoTerapias}
              items={terapias.map((t) => ({
                id: t.id,
                nombre: t.nombre,
                codigo: t.codigo,
                activo: t.activo,
              }))}
              valueId={value.terapiaEspecificaId || ''}
              placeholder={
                !especialidadId
                  ? 'Primero seleccione la especialidad…'
                  : 'Buscar o escribir terapia…'
              }
              errorHint={errorTerapias || undefined}
              hint={
                especialidadId && terapias.length > 0
                  ? `${terapias.length} terapia(s) para esta especialidad.`
                  : undefined
              }
              onChange={(id, nombre) => {
                const item = terapias.find((t) => t.id === id);
                onChange({
                  terapiaEspecificaId: id,
                  terapiaEspecificaNombre: nombre,
                  ...(item && item.activo === false
                    ? { estadoTerapia: 'inactivo' }
                    : {}),
                });
              }}
              onCreateNew={async (nombre) => {
                const creado = await crearNuevaTerapia(nombre);
                onChange({
                  terapiaEspecificaId: creado.id,
                  terapiaEspecificaNombre: creado.nombre,
                  estadoTerapia: terapiaEstadoValor,
                });
                return creado;
              }}
            />
          </div>
          <Field label="Estado (terapia)" required className="sm:col-span-4">
            <select
              disabled={disabled || especialidadInactiva}
              value={terapiaEstadoValor}
              onChange={(e) =>
                onChange({
                  estadoTerapia: normalizarEstadoProgramaTerapia(e.target.value),
                })
              }
              className={compact}
            >
              {OPCIONES_ESTADO_PROGRAMA_TERAPIA.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {value.terapiaEspecificaNombre ? (
          <p className="rounded-lg border border-green-100 bg-green-50/60 px-3 py-2 text-sm text-green-900 flex flex-wrap items-center gap-2">
            <span>
              Terapia: <strong>{value.terapiaEspecificaNombre}</strong>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                terapiaEstadoValor === 'activo'
                  ? 'bg-green-200 text-green-900'
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              {etiquetaEstadoProgramaTerapia(terapiaEstadoValor)}
            </span>
          </p>
        ) : null}
        <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-12">
          <Field label="Modalidad" required className="sm:col-span-6 lg:col-span-3">
            <select
              disabled={disabled}
              value={modalidad}
              onChange={(e) => onChange({ modalidad: e.target.value })}
              className={compact}
            >
              {OPCIONES_MODALIDAD_SESION.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>
          </Field>

          <div className="sm:col-span-12 lg:col-span-6">
            <MedicoPorEspecialidadSelect
              label="Terapeuta"
              required
              disabled={disabled}
              especialidadNombre={value.especialidadNombre}
              value={value.terapeutaNombre}
              onChange={(nombre, medicoId) =>
                onChange({
                  terapeutaNombre: nombre,
                  terapeutaId: medicoId ?? '',
                })
              }
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        Horario para{' '}
        <strong>
          {value.especialidadNombre}
          {value.terapiaEspecificaNombre ? ` · ${value.terapiaEspecificaNombre}` : ''}
        </strong>
        . Configure fechas, horas y días; al pulsar <strong>Generar horario</strong> se registra en
        el servidor (endpoint horario-terapia).
      </p>
      <div className="rounded-xl border border-green-100 bg-green-50/40 p-4 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-green-800">
          Especialista de este horario
        </p>
        <p className="text-xs text-gray-600">
          Se jala desde Terapia, pero también puede cambiarlo aquí antes de guardar el horario.
        </p>
        <MedicoPorEspecialidadSelect
          label="Terapeuta"
          required
          disabled={disabled}
          especialidadNombre={value.especialidadNombre}
          value={value.terapeutaNombre}
          onChange={(nombre, medicoId) =>
            onChange({
              terapeutaNombre: nombre,
              terapeutaId: medicoId ?? '',
            })
          }
        />
      </div>
      <PlanHorarioAtencionEditor
        disabled={disabled}
        fechaInicio={value.fechaInicio}
        fechaFin={value.fechaFin}
        frecuenciaSemanas={value.frecuenciaSemanas}
        horarioDias={value.horarioDias ?? []}
        horaInicio={value.horaInicio}
        horaFin={value.horaFin}
        onChange={onChange}
      />
    </div>
  );
}
