'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildMedicoPatchPayload,
  buildMedicoPostPayload,
  formatBackendErrorMessage,
  parseMedicosApi,
} from '@/lib/backendSync';
import { guardarEspecialidadMedicoCache } from '@/lib/medicoEspecialidadCache';
import { EspecialidadesMedicoDisplay } from '@/components/medicos/EspecialidadesMedicoDisplay';
import { EspecialidadesMultiSelect } from '@/components/ui/EspecialidadesMultiSelect';
import { useEspecialidadesCatalogo } from '@/hooks/useEspecialidadesCatalogo';
import {
  esTextoSoloIdsEspecialidad,
  resolverEspecialidadesVisuales,
  type EspecialidadItem,
} from '@/lib/especialidadApi';
import { fetchApi } from '@/lib/clientFetch';
import { guardarCacheMedicos } from '@/lib/offlineDataCache';
import { useBackendReachabilityStore } from '@/store/useBackendReachabilityStore';
import { useMedicosStore, type Medico, type MedicoEstado } from '@/store/useMedicosStore';

type NuevoMedicoForm = {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  dni: string;
  cmp: string;
  especialidadesIds: string[];
  telefono: string;
  email: string;
};

const estadoStyles: Record<MedicoEstado, string> = {
  Activo: 'bg-green-100 text-green-700',
  Inactivo: 'bg-gray-100 text-gray-600',
};

const formInicial: NuevoMedicoForm = {
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  dni: '',
  cmp: '',
  especialidadesIds: [],
  telefono: '',
  email: '',
};

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-gray-600">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-white transition-all duration-200 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20';

function idsEspecialidadesMedico(m: Medico, catalogo: EspecialidadItem[]): string[] {
  if (m.especialidadesIds && m.especialidadesIds.length > 0) {
    return [...m.especialidadesIds];
  }
  return resolverEspecialidadesVisuales(m, catalogo).ids;
}

function mismosIdsEspecialidad(a: string[], b: string[]): boolean {
  const norm = (arr: string[]) => {
    const ids = arr.map((id) => id.trim()).filter((id) => /^\d+$/.test(id));
    return Array.from(new Set(ids)).sort();
  };
  const sa = norm(a);
  const sb = norm(b);
  return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
}

export default function MedicosPage() {
  const [buscar, setBuscar] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'Todos' | MedicoEstado>('Todos');
  const [mostrarNuevo, setMostrarNuevo] = useState(false);
  const [selectedMedico, setSelectedMedico] = useState<Medico | null>(null);
  const [nuevoMedico, setNuevoMedico] = useState<NuevoMedicoForm>(formInicial);
  const [cargandoMedicos, setCargandoMedicos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error' | 'info'; texto: string } | null>(null);

  const formPanelRef = useRef<HTMLDivElement>(null);
  const primerCampoRef = useRef<HTMLInputElement>(null);

  const medicos = useMedicosStore((s) => s.medicos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);
  const {
    items: especialidades,
    cargando: cargandoEspecialidades,
    error: errorEspecialidades,
    usandoDefault: especialidadesReferencia,
  } = useEspecialidadesCatalogo();
  const updateMedico = useMedicosStore((s) => s.updateMedico);

  const [editandoMedico, setEditandoMedico] = useState(false);
  const [estadoEdit, setEstadoEdit] = useState<MedicoEstado>('Activo');
  const [especialidadesEditIds, setEspecialidadesEditIds] = useState<string[]>([]);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const cargarMedicos = useCallback(async () => {
    if (useBackendReachabilityStore.getState().debeOmitirFetch()) {
      setCargandoMedicos(false);
      return;
    }
    setCargandoMedicos(true);
    try {
      const res = await fetchApi('/api/medico', { method: 'GET' });
      if (res.ok) {
        const body = await res.json().catch(() => []);
        const actuales = useMedicosStore.getState().medicos;
        const parsed = parseMedicosApi(body, actuales);
        setMedicos(parsed);
        guardarCacheMedicos(parsed);
      }
    } catch {
      /* conservar lista local / caché */
    } finally {
      setCargandoMedicos(false);
    }
  }, [setMedicos]);

  useEffect(() => {
    void cargarMedicos();
  }, [cargarMedicos]);

  useEffect(() => {
    if (especialidades.length === 0 || cargandoEspecialidades) return;
    const actuales = useMedicosStore.getState().medicos;
    let changed = false;
    const enriched = actuales.map((m) => {
      const vis = resolverEspecialidadesVisuales(m, especialidades);
      if (vis.texto === '—') return m;
      const idsIguales =
        JSON.stringify(vis.ids) === JSON.stringify(m.especialidadesIds ?? []);
      if (vis.texto === m.especialidad && idsIguales) return m;
      changed = true;
      return {
        ...m,
        especialidad: vis.texto,
        especialidadesIds: vis.ids.length > 0 ? vis.ids : m.especialidadesIds,
      };
    });
    if (changed) setMedicos(enriched);
  }, [especialidades, cargandoEspecialidades, setMedicos]);

  useEffect(() => {
    if (!mostrarNuevo) return;
    const t = window.setTimeout(() => {
      formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      primerCampoRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(t);
  }, [mostrarNuevo]);

  const medicosFiltrados = useMemo(() => {
    const q = buscar.toLowerCase();
    return medicos
      .filter((m) => {
        const vis = resolverEspecialidadesVisuales(m, especialidades);
        const searchable = `${m.nombres} ${m.apellidos} ${m.dni} ${m.cmp} ${vis.texto} ${vis.nombres.join(' ')}`.toLowerCase();
        const matchBuscar = searchable.includes(q);
        const matchEstado = filtroEstado === 'Todos' || m.estado === filtroEstado;
        return matchBuscar && matchEstado;
      })
      .sort((a, b) => b.id - a.id);
  }, [buscar, filtroEstado, medicos, especialidades]);

  useEffect(() => {
    if (selectedMedico && !medicosFiltrados.some((m) => m.id === selectedMedico.id)) {
      setSelectedMedico(null);
      setEditandoMedico(false);
    }
  }, [medicosFiltrados, selectedMedico]);

  useEffect(() => {
    setEditandoMedico(false);
  }, [selectedMedico?.id]);

  const iniciarEdicionMedico = useCallback(() => {
    if (!selectedMedico) return;
    setEstadoEdit(selectedMedico.estado);
    setEspecialidadesEditIds(idsEspecialidadesMedico(selectedMedico, especialidades));
    setEditandoMedico(true);
    setMensaje(null);
  }, [selectedMedico, especialidades]);

  const cancelarEdicionMedico = useCallback(() => {
    setEditandoMedico(false);
    if (!selectedMedico) return;
    setEstadoEdit(selectedMedico.estado);
    setEspecialidadesEditIds(idsEspecialidadesMedico(selectedMedico, especialidades));
  }, [selectedMedico, especialidades]);

  const guardarEdicionMedico = async () => {
    if (!selectedMedico) return;

    const espIds = especialidadesEditIds.map((id) => id.trim()).filter((id) => /^\d+$/.test(id));
    const idsOriginales = idsEspecialidadesMedico(selectedMedico, especialidades);
    const cambioEstado = estadoEdit !== selectedMedico.estado;
    const cambioEspecialidades = !mismosIdsEspecialidad(espIds, idsOriginales);

    if (!cambioEstado && !cambioEspecialidades) {
      setEditandoMedico(false);
      return;
    }

    if (espIds.length === 0) {
      setMensaje({
        tipo: 'error',
        texto: 'Seleccione al menos una especialidad del catálogo.',
      });
      return;
    }

    if (cambioEspecialidades && especialidadesReferencia) {
      setMensaje({
        tipo: 'error',
        texto:
          'No hay conexión con el catálogo del servidor. Recargue la página para editar especialidades.',
      });
      return;
    }

    const vis = resolverEspecialidadesVisuales(
      { ...selectedMedico, especialidadesIds: espIds },
      especialidades
    );
    const patchLocal: Partial<Medico> = {};
    if (cambioEstado) patchLocal.estado = estadoEdit;
    if (cambioEspecialidades) {
      patchLocal.especialidadesIds = espIds;
      patchLocal.especialidadId = espIds[0];
      patchLocal.especialidad = vis.texto !== '—' ? vis.texto : vis.nombres.join(', ');
    }

    const backendId = selectedMedico.backendId?.trim();
    if (!backendId) {
      updateMedico(selectedMedico.id, patchLocal);
      const actualizado =
        useMedicosStore.getState().medicos.find((m) => m.id === selectedMedico.id) ?? null;
      if (actualizado) setSelectedMedico(actualizado);
      setEditandoMedico(false);
      setMensaje({
        tipo: 'info',
        texto: 'Cambios guardados solo en esta sesión. El médico no está vinculado al servidor.',
      });
      return;
    }

    setGuardandoEdicion(true);
    setMensaje({ tipo: 'info', texto: 'Actualizando médico...' });

    try {
      const toRemove = idsOriginales.filter((id) => !espIds.includes(id));
      const toAdd = espIds.filter((id) => !idsOriginales.includes(id));

      for (const espId of toRemove) {
        const resDel = await fetch(
          `/api/medico/${encodeURIComponent(backendId)}/especialidades/${encodeURIComponent(espId)}`,
          { method: 'DELETE' }
        );
        if (!resDel.ok && resDel.status !== 404) {
          const errJson = await resDel.json().catch(() => ({}));
          throw new Error(
            formatBackendErrorMessage(
              errJson,
              `No se pudo quitar la especialidad (código ${resDel.status}).`
            )
          );
        }
      }

      for (const espId of toAdd) {
        const resAdd = await fetch(
          `/api/medico/${encodeURIComponent(backendId)}/especialidades/${encodeURIComponent(espId)}`,
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
        );
        if (!resAdd.ok && resAdd.status !== 409) {
          const errJson = await resAdd.json().catch(() => ({}));
          throw new Error(
            formatBackendErrorMessage(
              errJson,
              `No se pudo asignar la especialidad (código ${resAdd.status}).`
            )
          );
        }
      }

      if (cambioEstado || toAdd.length > 0) {
        const res = await fetch(`/api/medico/${encodeURIComponent(backendId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            buildMedicoPatchPayload({
              estado: cambioEstado ? estadoEdit : undefined,
              especialidadesIds: toAdd.length > 0 ? espIds : undefined,
            })
          ),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(
            formatBackendErrorMessage(errJson, `No se pudo actualizar (código ${res.status}).`)
          );
        }
      }

      if (patchLocal.especialidad) {
        guardarEspecialidadMedicoCache(selectedMedico.dni, patchLocal.especialidad, backendId);
      }

      updateMedico(selectedMedico.id, patchLocal);
      await cargarMedicos();
      const actualizado =
        useMedicosStore.getState().medicos.find((m) => m.id === selectedMedico.id) ??
        useMedicosStore.getState().medicos.find((m) => m.backendId === backendId) ??
        { ...selectedMedico, ...patchLocal };
      setSelectedMedico(actualizado);
      setEditandoMedico(false);

      const partes: string[] = [];
      if (cambioEstado) partes.push(`estado: ${estadoEdit}`);
      if (cambioEspecialidades) partes.push('especialidades actualizadas');
      setMensaje({
        tipo: 'ok',
        texto: `Médico actualizado (${partes.join('; ')}).`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al conectar con el servidor.';
      setMensaje({ tipo: 'error', texto: msg });
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const cerrarFormulario = useCallback(() => {
    setMostrarNuevo(false);
    setNuevoMedico(formInicial);
  }, []);

  const abrirFormulario = useCallback(() => {
    setMensaje(null);
    setNuevoMedico(formInicial);
    setMostrarNuevo(true);
  }, []);

  const crearMedico = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const nombres = nuevoMedico.nombres.trim();
    const apellidoPaterno = nuevoMedico.apellidoPaterno.trim();
    const apellidoMaterno = nuevoMedico.apellidoMaterno.trim();
    const dni = nuevoMedico.dni.trim();
    const cmp = nuevoMedico.cmp.trim();
    const especialidadesIds = nuevoMedico.especialidadesIds.filter((id) => /^\d+$/.test(id.trim()));

    if (!nombres || !apellidoPaterno || !dni || !cmp || especialidadesIds.length === 0) {
      setMensaje({
        tipo: 'error',
        texto:
          'Completa los campos obligatorios: nombres, apellido paterno, DNI, CMP y al menos una especialidad del catálogo.',
      });
      return;
    }

    if (especialidadesReferencia) {
      setMensaje({
        tipo: 'error',
        texto:
          'No hay conexión con el catálogo del servidor. Recargue la página; sin eso las especialidades no se guardan en la base.',
      });
      return;
    }

    let payload: Record<string, unknown>;
    try {
      payload = buildMedicoPostPayload({
        nombres,
        apellidoPaterno,
        apellidoMaterno,
        dni,
        cmp,
        especialidadesIds,
        telefono: nuevoMedico.telefono.trim(),
        email: nuevoMedico.email.trim(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Datos del médico incompletos.';
      setMensaje({ tipo: 'error', texto: msg });
      return;
    }

    setGuardando(true);
    setMensaje({ tipo: 'info', texto: 'Guardando médico en el servidor...' });

    try {
      const res = await fetch('/api/medico', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          especialidades: especialidadesIds.map((id) => Number(id)),
          especialidadesIds,
        }),
      });

      if (!res.ok) {
        if (res.status === 404) {
          setMensaje({
            tipo: 'error',
            texto: 'El servicio de médicos no está disponible. No se guardó en la base de datos.',
          });
          setGuardando(false);
          return;
        }
        const errJson = await res.json().catch(() => ({}));
        throw new Error(
          formatBackendErrorMessage(
            errJson,
            `No se pudo guardar en la base de datos (código ${res.status}).`
          )
        );
      }

      const resBody = await res.json().catch(() => ({}));
      const backendId =
        typeof (resBody as { id?: unknown })?.id === 'string'
          ? String((resBody as { id: string }).id)
          : undefined;
      const espIdsBd = Array.isArray((resBody as { especialidades_ids?: unknown })?.especialidades_ids)
        ? ((resBody as { especialidades_ids: number[] }).especialidades_ids).map(String)
        : especialidadesIds;
      const espFromApi =
        typeof (resBody as { especialidad?: unknown })?.especialidad === 'string'
          ? String((resBody as { especialidad: string }).especialidad).trim()
          : '';
      const espResp = esTextoSoloIdsEspecialidad(espFromApi)
        ? especialidades
            .filter((e) => especialidadesIds.includes(e.id))
            .map((e) => e.nombre)
            .join(', ')
        : espFromApi ||
          especialidades
            .filter((e) => especialidadesIds.includes(e.id))
            .map((e) => e.nombre)
            .join(', ');
      guardarEspecialidadMedicoCache(dni, espResp, backendId);
      await cargarMedicos();
      const lista = useMedicosStore.getState().medicos;
      const creado =
        lista.find((m) => m.dni.replace(/\D/g, '') === dni.replace(/\D/g, '')) ?? null;
      if (creado) {
        updateMedico(creado.id, {
          especialidad: espResp,
          especialidadId: espIdsBd[0],
          especialidadesIds: espIdsBd,
        });
        setSelectedMedico(
          useMedicosStore.getState().medicos.find((m) => m.id === creado.id) ?? {
            ...creado,
            especialidad: espResp,
            especialidadId: espIdsBd[0],
            especialidadesIds: espIdsBd,
          }
        );
      }
      setMensaje({
        tipo: 'ok',
        texto: `Médico registrado correctamente. Especialidades: ${espResp}.`,
      });
      cerrarFormulario();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al conectar con el servidor.';
      setMensaje({
        tipo: 'error',
        texto: `${msg} Revise los datos e intente de nuevo; no se guardó en la base de datos.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6 scroll-smooth">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Terapeutas</h1>
          <p className="text-sm text-gray-500 mt-1">
            Registro del equipo terapéutico MoliTerapias. Busca, filtra y agrega profesionales al centro.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (mostrarNuevo ? cerrarFormulario() : abrirFormulario())}
          className={`px-5 py-2.5 rounded-xl text-sm font-medium shadow-sm shrink-0 transition-all duration-200 ${
            mostrarNuevo
              ? 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              : 'bg-green-600 text-white hover:bg-green-700'
          }`}
        >
          {mostrarNuevo ? 'Cerrar formulario' : '+ Nuevo terapeuta'}
        </button>
      </div>

      {mensaje && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm animate-tab-in ${
            mensaje.tipo === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : mensaje.tipo === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-blue-50 border-blue-200 text-blue-700'
          }`}
        >
          {mensaje.texto}
        </div>
      )}

      {mostrarNuevo && (
        <div
          ref={formPanelRef}
          className="bg-white rounded-2xl border border-green-200 shadow-sm shadow-green-100/40 p-5 space-y-4 animate-tab-in"
        >
          <div>
            <h3 className="text-sm font-semibold text-gray-800">Registrar nuevo médico</h3>
            <p className="text-xs text-gray-500 mt-1">
              Campos con asterisco son obligatorios. Al guardar se sincroniza con el servidor.
            </p>
          </div>
          <form
            onSubmit={(e) => void crearMedico(e)}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <Field label="Nombres" required>
              <input
                ref={primerCampoRef}
                className={inputClass}
                value={nuevoMedico.nombres}
                onChange={(e) => setNuevoMedico((prev) => ({ ...prev, nombres: e.target.value }))}
                placeholder="Ej: Andrea"
                autoComplete="given-name"
              />
            </Field>
            <Field label="Apellido paterno" required>
              <input
                className={inputClass}
                value={nuevoMedico.apellidoPaterno}
                onChange={(e) =>
                  setNuevoMedico((prev) => ({ ...prev, apellidoPaterno: e.target.value }))
                }
                placeholder="Ej: García"
                autoComplete="family-name"
              />
            </Field>
            <Field label="Apellido materno">
              <input
                className={inputClass}
                value={nuevoMedico.apellidoMaterno}
                onChange={(e) =>
                  setNuevoMedico((prev) => ({ ...prev, apellidoMaterno: e.target.value }))
                }
                placeholder="Ej: López"
                autoComplete="family-name"
              />
            </Field>
            <Field label="DNI" required>
              <input
                className={inputClass}
                value={nuevoMedico.dni}
                onChange={(e) =>
                  setNuevoMedico((prev) => ({
                    ...prev,
                    dni: e.target.value.replace(/\D/g, ''),
                  }))
                }
                placeholder="Solo números (ej. 12345678)"
                inputMode="numeric"
                pattern="\d*"
              />
            </Field>
            <Field label="CMP / Código colegiatura" required>
              <input
                className={inputClass}
                value={nuevoMedico.cmp}
                onChange={(e) =>
                  setNuevoMedico((prev) => ({
                    ...prev,
                    cmp: e.target.value.replace(/\D/g, ''),
                  }))
                }
                placeholder="Solo números (ej. 0392)"
                inputMode="numeric"
                pattern="\d*"
              />
            </Field>
            <EspecialidadesMultiSelect
              required
              items={especialidades}
              cargando={cargandoEspecialidades}
              errorCatalogo={errorEspecialidades}
              valueIds={nuevoMedico.especialidadesIds}
              onChange={(ids) =>
                setNuevoMedico((prev) => ({
                  ...prev,
                  especialidadesIds: ids,
                }))
              }
              placeholder="Buscar y agregar especialidad (ej. Cardiología)…"
              inputClassName={inputClass}
            />
            {especialidadesReferencia ? (
              <p className="text-[11px] text-amber-700 md:col-span-2 lg:col-span-3">
                Catálogo de referencia: conecte el servidor para usar IDs reales del catálogo.
              </p>
            ) : (
              <p className="text-[11px] text-gray-500 md:col-span-2 lg:col-span-3">
                Elija una o más especialidades antes de guardar. Se envían al servidor como{' '}
                <span className="font-mono text-[10px]">especialidades: [1, 2, 4]</span> (IDs del
                catálogo).
              </p>
            )}
            <Field label="Teléfono">
              <input
                className={inputClass}
                value={nuevoMedico.telefono}
                onChange={(e) =>
                  setNuevoMedico((prev) => ({
                    ...prev,
                    telefono: e.target.value.replace(/\D/g, ''),
                  }))
                }
                placeholder="Solo números (ej. 96048870)"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
              />
            </Field>
            <Field label="Correo electrónico">
              <input
                type="email"
                inputMode="email"
                className={inputClass}
                value={nuevoMedico.email}
                onChange={(e) => setNuevoMedico((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="correo@ejemplo.com"
                autoComplete="email"
              />
              <p className="text-[11px] text-gray-500 mt-1">
                Opcional. Si lo completa, use formato nombre@dominio.com (ej. medico@clinica.pe).
              </p>
            </Field>
            <div className="md:col-span-2 lg:col-span-3 flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={cerrarFormulario}
                disabled={guardando}
                className="px-4 py-2.5 rounded-xl text-sm border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 transition-colors duration-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  guardando ||
                  especialidadesReferencia ||
                  cargandoEspecialidades ||
                  nuevoMedico.especialidadesIds.length === 0
                }
                className="px-4 py-2.5 rounded-xl text-sm bg-green-600 text-white hover:bg-green-700 disabled:opacity-60 disabled:cursor-wait transition-all duration-200"
              >
                {guardando ? 'Guardando...' : 'Guardar médico'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Buscar por nombre, DNI, CMP o especialidad..."
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          className="flex-1 rounded-xl border border-gray-200 px-4 py-2.5 text-sm bg-white transition-all duration-200 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
        />
        <div className="flex items-center gap-2">
          {(['Todos', 'Activo', 'Inactivo'] as const).map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setFiltroEstado(e)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                filtroEstado === e
                  ? 'bg-green-600 text-white shadow-sm'
                  : 'bg-white text-gray-600 border border-gray-200 hover:border-green-200 hover:bg-green-50/40'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden transition-shadow duration-200 hover:shadow-md">
          <div className="px-4 py-2 border-b border-gray-50 flex items-center justify-between text-xs text-gray-500">
            <span>
              {cargandoMedicos
                ? 'Sincronizando con el servidor...'
                : `${medicosFiltrados.length} médico(s) en el listado`}
            </span>
            <button
              type="button"
              onClick={() => void cargarMedicos()}
              disabled={cargandoMedicos}
              className="text-green-700 font-medium hover:underline disabled:opacity-50 transition-opacity duration-200"
            >
              Actualizar
            </button>
          </div>
          <div className="max-h-[62vh] overflow-y-auto scroll-smooth">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80 sticky top-0 z-10">
                <tr className="text-gray-500 text-xs uppercase tracking-wider">
                  <th className="p-4 text-left font-medium">Médico</th>
                  <th className="p-4 text-left font-medium">CMP</th>
                  <th className="p-4 text-left font-medium">Especialidad</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {medicosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-gray-400">
                      {cargandoMedicos ? 'Cargando médicos...' : 'No hay médicos que coincidan con el filtro.'}
                    </td>
                  </tr>
                ) : (
                  medicosFiltrados.map((m) => (
                    <tr
                      key={m.backendId ?? `med-${m.id}`}
                      onClick={() => setSelectedMedico(m)}
                      className={`border-t border-gray-50 hover:bg-green-50/30 cursor-pointer transition-colors duration-150 ease-out active:bg-green-50/50 ${
                        selectedMedico?.id === m.id ? 'bg-green-50/50' : ''
                      }`}
                    >
                      <td className="p-4">
                        <p className="font-medium text-gray-700">
                          {m.nombres} {m.apellidos}
                        </p>
                        <p className="text-xs text-gray-400">DNI: {m.dni}</p>
                      </td>
                      <td className="p-4 text-gray-600 font-mono">{m.cmp}</td>
                      <td className="p-4 text-gray-600">
                        <EspecialidadesMedicoDisplay
                          medico={m}
                          catalogo={especialidades}
                          compact
                        />
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors duration-200 ${estadoStyles[m.estado]}`}
                        >
                          {m.estado}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 lg:sticky lg:top-6 h-fit transition-shadow duration-200 hover:shadow-md">
          {selectedMedico ? (
            <div key={selectedMedico.id} className="space-y-3 animate-tab-in">
              <h3 className="font-semibold text-gray-800">
                {selectedMedico.nombres} {selectedMedico.apellidos}
              </h3>
              <p className="text-sm text-gray-600">
                <span className="font-medium">DNI:</span> {selectedMedico.dni}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">CMP:</span> {selectedMedico.cmp}
              </p>
              <div className="text-sm text-gray-600 space-y-1">
                <span className="font-medium">Especialidades:</span>
                <EspecialidadesMedicoDisplay
                  medico={selectedMedico}
                  catalogo={especialidades}
                  className="mt-1"
                />
              </div>
              <p className="text-sm text-gray-600">
                <span className="font-medium">Teléfono:</span> {selectedMedico.telefono}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">Email:</span> {selectedMedico.email}
              </p>
              <div className="pt-2 border-t border-gray-100 space-y-3">
                {editandoMedico ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Especialidades
                      </p>
                      <EspecialidadesMultiSelect
                        label=""
                        required
                        items={especialidades}
                        cargando={cargandoEspecialidades}
                        errorCatalogo={errorEspecialidades}
                        valueIds={especialidadesEditIds}
                        onChange={(ids) => setEspecialidadesEditIds(ids)}
                        disabled={guardandoEdicion || especialidadesReferencia}
                        placeholder="Buscar y añadir especialidad..."
                      />
                      {especialidadesReferencia ? (
                        <p className="text-xs text-amber-700">
                          Sin catálogo del servidor no se pueden editar especialidades.
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Estado laboral
                      </p>
                      <div className="flex gap-2">
                        {(['Activo', 'Inactivo'] as const).map((e) => (
                          <button
                            key={e}
                            type="button"
                            disabled={guardandoEdicion}
                            onClick={() => setEstadoEdit(e)}
                            className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium border transition-all duration-200 ${
                              estadoEdit === e
                                ? e === 'Activo'
                                  ? 'bg-green-600 text-white border-green-600'
                                  : 'bg-gray-600 text-white border-gray-600'
                                : 'bg-white text-gray-600 border-gray-200 hover:border-green-200'
                            } disabled:opacity-50`}
                          >
                            {e}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={cancelarEdicionMedico}
                        disabled={guardandoEdicion}
                        className="flex-1 px-3 py-2 rounded-xl text-sm border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => void guardarEdicionMedico()}
                        disabled={
                          guardandoEdicion ||
                          (estadoEdit === selectedMedico.estado &&
                            mismosIdsEspecialidad(
                              especialidadesEditIds,
                              idsEspecialidadesMedico(selectedMedico, especialidades)
                            ))
                        }
                        className="flex-1 px-3 py-2 rounded-xl text-sm bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-wait"
                      >
                        {guardandoEdicion ? 'Guardando...' : 'Guardar'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Estado laboral
                      </p>
                      <button
                        type="button"
                        onClick={iniciarEdicionMedico}
                        className="text-sm text-green-700 font-medium hover:underline shrink-0"
                      >
                        Editar
                      </button>
                    </div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-xs ${estadoStyles[selectedMedico.estado]}`}
                    >
                      {selectedMedico.estado}
                    </span>
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-400">Selecciona un médico para ver su información.</p>
          )}
        </div>
      </div>
    </div>
  );
}
