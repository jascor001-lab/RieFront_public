'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { AnimatedTabPanel } from '@/components/ui/AnimatedTabPanel';
import {
  TerapiasEspecialidadesFields,
  type SubtabTerapiasKey,
} from '@/components/terapias/TerapiasEspecialidadesFields';
import { useEspecialidadesCatalogo } from '@/hooks/useEspecialidadesCatalogo';
import { useTerapiasCatalogoTotal } from '@/hooks/useTerapiasCatalogoTotal';
import {
  contarProgramasPorPaso,
  pasoTieneCambiosSinGuardar,
  type ProgramaTerapia,
} from '@/lib/programaTerapia';
import type { PlanIntervencion } from '@/lib/planIntervencionSync';
import {
  validarSubtabEspecialidad,
  validarSubtabHorario,
  validarSubtabTerapia,
} from '@/lib/terapiasEspecialidadesValidacion';

const ORDEN: SubtabTerapiasKey[] = ['especialidad', 'terapia', 'horario'];

const BOTON_GENERAR: Record<SubtabTerapiasKey, string> = {
  especialidad: 'Generar especialidad',
  terapia: 'Generar terapia',
  horario: 'Generar horario',
};

type Props = {
  plan: PlanIntervencion;
  onChange: (patch: Partial<PlanIntervencion>) => void;
  disabled?: boolean;
  programas: ProgramaTerapia[];
  programaEditandoId: string | null;
  subtabInicial?: SubtabTerapiasKey;
  onGuardarPaso: (paso: SubtabTerapiasKey) => void | Promise<void>;
  guardando?: boolean;
  saveError?: string;
  childrenFooter?: ReactNode;
};

export function TerapiasEspecialidadesSubtabs({
  plan,
  onChange,
  disabled = false,
  programas,
  programaEditandoId,
  subtabInicial = 'especialidad',
  onGuardarPaso,
  guardando = false,
  saveError = '',
  childrenFooter,
}: Props) {
  const [subtab, setSubtab] = useState<SubtabTerapiasKey>(subtabInicial);
  const [navError, setNavError] = useState('');

  const { items: especialidadesCatalogo } = useEspecialidadesCatalogo();
  const { total: totalTerapiasCatalogo } = useTerapiasCatalogoTotal();

  const conteosGuardados = useMemo(() => contarProgramasPorPaso(programas), [programas]);

  const programaActual = useMemo(
    () => programas.find((p) => p.id === programaEditandoId) ?? null,
    [programas, programaEditandoId]
  );

  const indice = ORDEN.indexOf(subtab);

  const etiquetaSubtab = (key: SubtabTerapiasKey) => {
    if (key === 'especialidad') {
      const n = conteosGuardados.especialidad || especialidadesCatalogo.length;
      return `Especialidad (${n})`;
    }
    if (key === 'terapia') {
      const n = conteosGuardados.terapia || totalTerapiasCatalogo;
      return `Terapia (${n})`;
    }
    const n = conteosGuardados.horario;
    return n > 0 ? `Horario (${n})` : 'Horario';
  };

  const planGuardado = programaActual?.plan ?? null;

  const cambiosSinGuardar = (paso: SubtabTerapiasKey): boolean =>
    !!planGuardado && pasoTieneCambiosSinGuardar(paso, planGuardado, plan);

  const puedeIrA = (key: SubtabTerapiasKey): boolean => {
    if (key === 'especialidad') return true;
    if (!programaEditandoId || !programaActual?.etapas.especialidad) return false;
    if (key === 'terapia') {
      return !cambiosSinGuardar('especialidad');
    }
    if (key === 'horario') {
      return programaActual.etapas.terapia && !cambiosSinGuardar('especialidad') && !cambiosSinGuardar('terapia');
    }
    return false;
  };

  const irASubtab = (key: SubtabTerapiasKey) => {
    if (!puedeIrA(key)) {
      if (key === 'terapia') {
        if (!programaEditandoId || !programaActual?.etapas.especialidad) {
          setNavError('Genere primero la especialidad en el paso 1 (registro nuevo o en edición).');
        } else if (cambiosSinGuardar('especialidad')) {
          setNavError('Guarde la especialidad con el botón del paso 1 antes de continuar.');
        }
      } else if (key === 'horario') {
        if (!programaActual?.etapas.terapia) {
          setNavError('Genere primero la terapia en el paso 2.');
        } else if (cambiosSinGuardar('especialidad')) {
          setNavError('Guarde la especialidad en el paso 1.');
        } else if (cambiosSinGuardar('terapia')) {
          setNavError('Guarde la terapia en el paso 2 antes del horario.');
        }
      }
      return;
    }
    setNavError('');
    setSubtab(key);
  };

  const validarPasoActual = (): string | null => {
    if (subtab === 'especialidad') return validarSubtabEspecialidad(plan);
    if (subtab === 'terapia') return validarSubtabTerapia(plan);
    return validarSubtabHorario(plan);
  };

  const generarPaso = () => {
    const err = validarPasoActual();
    if (err) {
      setNavError(err);
      return;
    }
    setNavError('');
    void Promise.resolve(onGuardarPaso(subtab));
  };

  const avanzar = () => {
    const err = validarPasoActual();
    if (err) {
      setNavError(err);
      return;
    }
    if (subtab === 'especialidad') {
      if (!programaEditandoId || !programaActual?.etapas.especialidad) {
        setNavError('Pulse Generar especialidad antes de continuar.');
        return;
      }
      if (cambiosSinGuardar('especialidad')) {
        setNavError('Guarde la especialidad antes de continuar.');
        return;
      }
      setNavError('');
      setSubtab('terapia');
      return;
    }
    if (subtab === 'terapia') {
      if (!programaActual?.etapas.terapia) {
        setNavError('Pulse Generar terapia antes de continuar.');
        return;
      }
      if (cambiosSinGuardar('terapia')) {
        setNavError('Guarde la terapia antes de continuar.');
        return;
      }
      setNavError('');
      setSubtab('horario');
    }
  };

  const retroceder = () => {
    setNavError('');
    if (subtab === 'horario') setSubtab('terapia');
    else if (subtab === 'terapia') setSubtab('especialidad');
  };

  const pasoGuardado =
    subtab === 'especialidad'
      ? programaActual?.etapas.especialidad
      : subtab === 'terapia'
        ? programaActual?.etapas.terapia
        : programaActual?.etapas.horario;

  const tabBtn = (key: SubtabTerapiasKey) => {
    const activo = subtab === key;
    const bloqueado = !puedeIrA(key);
    return (
      <button
        key={key}
        type="button"
        disabled={bloqueado && !activo}
        onClick={() => irASubtab(key)}
        className={`px-4 py-2 text-sm font-semibold rounded-xl transition-all ${
          activo
            ? 'bg-green-600 text-white shadow-sm'
            : bloqueado
              ? 'text-gray-400 cursor-not-allowed'
              : 'text-gray-600 hover:bg-green-50 hover:text-green-700'
        }`}
      >
        {etiquetaSubtab(key)}
      </button>
    );
  };

  const errMostrar = navError || saveError;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-green-100 bg-white p-2 shadow-sm">
        {ORDEN.map(tabBtn)}
      </div>

      <div className="rounded-full bg-gray-100 p-0.5">
        <div
          className="h-1.5 rounded-full bg-gradient-to-r from-green-500 to-teal-400 transition-all duration-500"
          style={{ width: `${((indice + 1) / ORDEN.length) * 100}%` }}
        />
      </div>

      {programaEditandoId && programaActual ? (
        <div className="rounded-lg border border-green-200 bg-green-50/80 px-3 py-2 text-sm text-green-900">
          <p>
            Editando solo este registro: <strong>{programaActual.nombre}</strong>
          </p>
          <p className="mt-0.5 text-xs text-green-800">
            Los cambios no afectan a otros hasta guardar cada paso.
            {programaActual.etapas.especialidad ? ' · Especialidad ✓' : ''}
            {programaActual.etapas.terapia ? ' · Terapia ✓' : ''}
            {programaActual.etapas.horario ? ' · Horario ✓' : ''}
          </p>
        </div>
      ) : (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          <strong>Nuevo registro</strong> (independiente de la lista). Elija o agregue la
          especialidad y pulse <strong>Generar especialidad</strong>. Use{' '}
          <strong>Editar</strong> en la lista para modificar un registro existente.
        </p>
      )}

      <AnimatedTabPanel panelKey={subtab} direction="forward" className="min-h-[12rem]">
        <TerapiasEspecialidadesFields
          seccion={subtab}
          value={plan}
          onChange={onChange}
          disabled={disabled}
        />
      </AnimatedTabPanel>

      {pasoGuardado && !cambiosSinGuardar(subtab) ? (
        <p className="text-sm font-medium text-green-700" role="status">
          Este paso ya está guardado en este registro. Puede actualizarlo con el mismo botón.
        </p>
      ) : null}

      {cambiosSinGuardar(subtab) ? (
        <p className="text-sm font-medium text-amber-800" role="status">
          Hay cambios sin guardar en este paso. Pulse{' '}
          <strong>{BOTON_GENERAR[subtab]}</strong> para aplicarlos solo a este registro.
        </p>
      ) : null}

      {errMostrar ? (
        <p className="text-sm font-medium text-red-600" role="alert">
          {errMostrar}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
        {indice > 0 ? (
          <button
            type="button"
            disabled={disabled || guardando}
            onClick={retroceder}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            ← Anterior
          </button>
        ) : null}

        <button
          type="button"
          disabled={disabled || guardando}
          onClick={generarPaso}
          className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-green-700 disabled:opacity-50"
        >
          {guardando
            ? 'Guardando…'
            : pasoGuardado && programaEditandoId
              ? `Actualizar ${subtab === 'especialidad' ? 'especialidad' : subtab === 'terapia' ? 'terapia' : 'horario'}`
              : BOTON_GENERAR[subtab]}
        </button>

        {subtab !== 'horario' ? (
          <button
            type="button"
            disabled={disabled || guardando}
            onClick={avanzar}
            className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm font-semibold text-green-800 hover:bg-green-100"
          >
            Continuar →
          </button>
        ) : null}

        {childrenFooter}
      </div>
    </div>
  );
}
