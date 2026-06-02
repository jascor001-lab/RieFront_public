'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  TerapiasEspecialidadesSubtabs,
} from '@/components/terapias/TerapiasEspecialidadesSubtabs';
import type { SubtabTerapiasKey } from '@/components/terapias/TerapiasEspecialidadesFields';
import { ProgramasTerapiaRegistroLista } from '@/components/terapias/ProgramasTerapiaRegistroLista';
import type { PlanIntervencion } from '@/lib/planIntervencionSync';
import { crearHorarioTerapiaEnBd } from '@/lib/horarioTerapiaApi';
import { normalizarEstadoProgramaTerapia } from '@/lib/catalogoProgramaTerapia';
import {
  EVENTO_PROGRAMAS_TERAPIA,
  cambiarEstadoProgramaTerapia,
  clonarPlanIntervencion,
  guardarPasoPrograma,
  guardarProgramasTerapia,
  leerProgramasTerapia,
  parcheEstadoEnPlan,
  planFormularioCorrespondeAPrograma,
  programaTerapiaEstaEfectivamenteActivo,
  sincronizarActivoEspecialidadEnCatalogo,
  sincronizarEstadoPlanEnPrograma,
  planIntervencionVacio,
  subtabInicialParaPrograma,
  type ProgramaTerapia,
} from '@/lib/programaTerapia';
import { NAV } from '@/lib/terminologiaMoliRie';

export default function TerapiasEspecialidadesPage() {
  const [plan, setPlan] = useState<PlanIntervencion>(planIntervencionVacio);
  const [programaEditandoId, setProgramaEditandoId] = useState<string | null>(null);
  const [programas, setProgramas] = useState<ProgramaTerapia[]>([]);
  const [saveOk, setSaveOk] = useState('');
  const [saveError, setSaveError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [subtabInicial, setSubtabInicial] = useState<'especialidad' | 'terapia' | 'horario'>(
    'especialidad'
  );
  const [formSessionKey, setFormSessionKey] = useState('nuevo');

  const recargar = useCallback(() => {
    setProgramas(leerProgramasTerapia());
  }, []);

  useEffect(() => {
    recargar();
    const onUpdate = () => recargar();
    window.addEventListener(EVENTO_PROGRAMAS_TERAPIA, onUpdate);
    return () => window.removeEventListener(EVENTO_PROGRAMAS_TERAPIA, onUpdate);
  }, [recargar]);

  const patchPlan = useCallback(
    (patch: Partial<PlanIntervencion>) => {
      const esCambioEstado =
        patch.estadoPrograma !== undefined || patch.estadoTerapia !== undefined;

      setPlan((prev) => {
        let next: PlanIntervencion = { ...prev, ...patch };
        if (
          patch.estadoPrograma !== undefined &&
          normalizarEstadoProgramaTerapia(patch.estadoPrograma) === 'inactivo'
        ) {
          next = { ...next, estadoTerapia: 'inactivo' };
        }

        const idLista = programaEditandoId;
        if (idLista && esCambioEstado) {
          const estadoPrograma = normalizarEstadoProgramaTerapia(next.estadoPrograma);
          const estadoTerapia = normalizarEstadoProgramaTerapia(next.estadoTerapia ?? 'activo');
          setProgramas((progs) => {
            const actualizados = sincronizarEstadoPlanEnPrograma(progs, idLista, {
              estadoPrograma,
              estadoTerapia,
            });
            guardarProgramasTerapia(actualizados);
            return actualizados;
          });
        }

        return next;
      });
      setSaveOk('');
      setSaveError('');
    },
    [programaEditandoId]
  );

  const handleNuevo = () => {
    setPlan(planIntervencionVacio());
    setProgramaEditandoId(null);
    setSubtabInicial('especialidad');
    setFormSessionKey(`nuevo-${Date.now()}`);
    setSaveOk('');
    setSaveError('');
  };

  const handleCargar = (prog: ProgramaTerapia) => {
    if (prog.id === programaEditandoId) return;
    setPlan(clonarPlanIntervencion(prog.plan));
    setProgramaEditandoId(prog.id);
    setSubtabInicial(subtabInicialParaPrograma(prog));
    setFormSessionKey(prog.id);
    setSaveOk('');
    setSaveError('');
  };

  const handleCambiarEstado = (id: string) => {
    const prog = programas.find((p) => p.id === id);
    if (!prog) return;
    const activo = programaTerapiaEstaEfectivamenteActivo(prog);
    const nuevoEstado = activo ? 'inactivo' : 'activo';
    const next = cambiarEstadoProgramaTerapia(programas, id, nuevoEstado);
    const actualizado = next.find((p) => p.id === id);
    setProgramas(next);
    guardarProgramasTerapia(next);

    const debeSyncFormulario =
      programaEditandoId === id ||
      (actualizado &&
        planFormularioCorrespondeAPrograma(plan, actualizado, programaEditandoId));
    if (debeSyncFormulario && actualizado) {
      if (!programaEditandoId) setProgramaEditandoId(id);
      setPlan((prev) => ({ ...prev, ...parcheEstadoEnPlan(prev, nuevoEstado) }));
    }

    setSaveOk(nuevoEstado === 'activo' ? 'Registro activado.' : 'Registro inactivado.');
    setSaveError('');
  };

  const handleGuardarPaso = async (paso: SubtabTerapiasKey) => {
    setSaveError('');
    setSaveOk('');
    setGuardando(true);
    try {
      let avisoHorario = '';
      if (paso === 'horario') {
        const horarioBd = await crearHorarioTerapiaEnBd(plan);
        if (!horarioBd.ok) {
          throw new Error(horarioBd.message ?? 'No se pudo guardar el horario en el servidor.');
        }
        if (horarioBd.skipped && horarioBd.message) avisoHorario = horarioBd.message;
        else if (horarioBd.message) avisoHorario = horarioBd.message;
      }

      const { programas: next, id, mensaje } = guardarPasoPrograma(
        paso,
        plan,
        programas,
        programaEditandoId
      );
      setProgramas(next);
      guardarProgramasTerapia(next);
      setProgramaEditandoId(id);
      const guardado = next.find((p) => p.id === id);
      if (guardado) setPlan(clonarPlanIntervencion(guardado.plan));
      if (paso === 'especialidad' && plan.especialidadId.trim()) {
        await sincronizarActivoEspecialidadEnCatalogo(
          plan.especialidadId,
          plan.estadoPrograma !== 'inactivo'
        );
      }
      setSaveOk(avisoHorario ? `${mensaje} ${avisoHorario}` : mensaje);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{NAV.terapiasEspecialidades}</h1>
          <p className="mt-1 text-sm text-gray-600">
            Guarde cada paso por separado: <strong>Generar especialidad</strong>, luego{' '}
            <strong>Generar terapia</strong> y <strong>Generar horario</strong>. El programa
            completo queda disponible en el plan de intervención del expediente.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNuevo}
          className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
        >
          Nuevo registro
        </button>
      </div>

      <section
        className={`rounded-2xl border bg-white p-5 shadow-sm ${
          programaEditandoId ? 'border-green-200 ring-1 ring-green-100' : 'border-gray-200'
        }`}
      >
        <TerapiasEspecialidadesSubtabs
          key={formSessionKey}
          subtabInicial={subtabInicial}
          plan={plan}
          onChange={patchPlan}
          disabled={guardando}
          programas={programas}
          programaEditandoId={programaEditandoId}
          onGuardarPaso={handleGuardarPaso}
          guardando={guardando}
          saveError={saveError}
          childrenFooter={
            saveOk ? (
              <p className="text-sm font-medium text-green-700" role="status">
                {saveOk}
              </p>
            ) : null
          }
        />
      </section>

      {programas.length > 0 ? (
        <ProgramasTerapiaRegistroLista
          modo="gestion"
          titulo="Registros"
          programas={programas}
          editandoId={programaEditandoId}
          disabled={guardando}
          onEditar={handleCargar}
          onCambiarEstado={handleCambiarEstado}
        />
      ) : null}
    </div>
  );
}
