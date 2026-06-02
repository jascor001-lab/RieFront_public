'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useHistoriasSync } from '@/hooks/useHistoriasSync';
import EvolucionSeguimientoFields from '@/components/historia-clinica/EvolucionSeguimientoFields';
import {
  expedienteTerapeuticoVacio,
  parseExpedienteJson,
  resumenExpedienteModulos1a4,
  serializarExpedienteJson,
  type ExpedienteTerapeutico,
} from '@/lib/expedienteTerapeutico';
import { obtenerFechaPeruHoy } from '@/lib/fechaPeru';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import type { HistoriaClinica, SeguimientoClinico } from '@/store/useHistoriasStore';

function fechaHoraLocalIso(fechaIso: string): string {
  const fecha = fechaIso || obtenerFechaPeruHoy();
  return `${fecha}T12:00:00`;
}

function resumenSesion(s: SeguimientoClinico, index: number): string {
  const fecha = s.fechaHora?.slice(0, 10) || '';
  const hora = s.fechaHora?.slice(11, 16) || '';
  return `${s.id || `EV-${String(index + 1).padStart(4, '0')}`} · ${fecha || 'sin fecha'}${
    hora ? ` ${hora}` : ''
  }`;
}

function fechaSesionOrdenMs(fechaHora: string | undefined): number {
  const t = fechaHora ? new Date(fechaHora).getTime() : 0;
  return Number.isFinite(t) ? t : 0;
}

export default function EvolucionesTerapeuticasPage() {
  const { cargando, errorSync, refrescar } = useHistoriasSync();
  const historias = useHistoriasStore((s) => s.historias);
  const seguimientos = useHistoriasStore((s) => s.seguimientos);
  const addSeguimiento = useHistoriasStore((s) => s.addSeguimiento);
  const updateHistoria = useHistoriasStore((s) => s.updateHistoria);

  const [busquedaPaciente, setBusquedaPaciente] = useState('');
  const [comboAbierto, setComboAbierto] = useState(false);
  const [historiaId, setHistoriaId] = useState<number | null>(null);
  const [sesionId, setSesionId] = useState('');
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [expediente, setExpediente] = useState<ExpedienteTerapeutico>(expedienteTerapeuticoVacio());

  const opcionesHistoria = useMemo(
    () =>
      historias
        .map((h) => ({
          id: h.id,
          label: `${h.paciente} · ${h.dni} · ${h.codigo}`,
          nombre: h.paciente.toLowerCase(),
          dni: String(h.dni ?? '').replace(/\D/g, ''),
          codigo: String(h.codigo ?? '').trim().toLowerCase(),
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [historias]
  );
  const comboRef = useRef<HTMLDivElement>(null);
  const opcionesFiltradas = useMemo(() => {
    const key = busquedaPaciente.trim().toLowerCase();
    if (!key) return opcionesHistoria;
    const dniDigits = key.replace(/\D/g, '');
    return opcionesHistoria.filter(
      (o) =>
        o.nombre.includes(key) ||
        o.codigo.includes(key) ||
        (dniDigits.length > 0 && o.dni.includes(dniDigits))
    );
  }, [opcionesHistoria, busquedaPaciente]);

  const historiaSeleccionada = useMemo(
    () => historias.find((h) => h.id === historiaId) ?? null,
    [historias, historiaId]
  );

  const sesionesHistoria = useMemo(
    () => seguimientos.filter((s) => s.historiaId === historiaId),
    [seguimientos, historiaId]
  );
  const sesionesOrdenadas = useMemo(
    () => [...sesionesHistoria].sort((a, b) => fechaSesionOrdenMs(a.fechaHora) - fechaSesionOrdenMs(b.fechaHora)),
    [sesionesHistoria]
  );

  useEffect(() => {
    if (!historiaSeleccionada) return;
    const seleccion = opcionesHistoria.find((o) => o.id === historiaSeleccionada.id);
    if (seleccion) setBusquedaPaciente(seleccion.label);
  }, [historiaSeleccionada, opcionesHistoria]);

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (!comboRef.current) return;
      if (!comboRef.current.contains(ev.target as Node)) {
        setComboAbierto(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!historiaSeleccionada) {
      setExpediente(expedienteTerapeuticoVacio());
      setSesionId('');
      return;
    }
    setExpediente(parseExpedienteJson(historiaSeleccionada.expedienteJson));
    setSesionId('');
  }, [historiaSeleccionada]);

  const bloquesResumen = useMemo(() => {
    if (!historiaSeleccionada) return [];
    return resumenExpedienteModulos1a4(expediente, historiaSeleccionada);
  }, [expediente, historiaSeleccionada]);

  const cargarSesion = (id: string) => {
    setSesionId(id);
    if (!id || id === '__nueva__') {
      setExpediente((prev) => ({
        ...prev,
        evolucionSesion: { ...expedienteTerapeuticoVacio().evolucionSesion, fecha: obtenerFechaPeruHoy() },
      }));
      return;
    }
    const sesion = sesionesHistoria.find((s) => s.id === id);
    if (!sesion) return;
    setExpediente((prev) => ({
      ...prev,
      evolucionSesion: {
        fecha: sesion.fechaHora?.slice(0, 10) || obtenerFechaPeruHoy(),
        actividadRealizada: sesion.subjetivo || '',
        respuestaPaciente: sesion.objetivo || '',
        observaciones: sesion.observaciones || '',
        asistioSesion: !!sesion.asistioSesion,
        requiereSeguimiento: false,
        fechaSeguimiento: '',
      },
    }));
  };

  const guardarSesion = () => {
    if (!historiaSeleccionada) return;
    const ev = expediente.evolucionSesion;
    if (!ev.fecha.trim() || !ev.actividadRealizada.trim() || !ev.respuestaPaciente.trim()) {
      setMensaje({
        tipo: 'error',
        texto: 'Complete fecha, actividad realizada y respuesta del paciente.',
      });
      return;
    }
    setGuardando(true);
    try {
      const hoy = obtenerFechaPeruHoy();
      addSeguimiento({
        id: sesionId && sesionId !== '__nueva__' ? sesionId : undefined,
        historiaId: historiaSeleccionada.id,
        fechaHora: fechaHoraLocalIso(ev.fecha),
        medico: historiaSeleccionada.terapeuta || '—',
        areaProcedencia: 'TERAPIA_APOYO',
        tipoAtencion: 'seguimiento',
        subjetivo: ev.actividadRealizada,
        objetivo: ev.respuestaPaciente,
        evaluacion: ev.requiereSeguimiento ? 'Requiere seguimiento' : 'Sin seguimiento programado',
        plan: ev.fechaSeguimiento || '',
        observaciones: ev.observaciones,
        asistioSesion: !!ev.asistioSesion,
      });

      const siguiente = {
        ...expediente,
        evolucionSesion: {
          ...ev,
        },
      };
      updateHistoria(historiaSeleccionada.id, {
        expedienteJson: serializarExpedienteJson(siguiente),
        evolucion: ev.observaciones || ev.respuestaPaciente,
        ultimaActualizacion: hoy,
      });

      setMensaje({ tipo: 'ok', texto: 'Sesión de evolución guardada correctamente.' });
      setSesionId('__nueva__');
      setExpediente((prev) => ({
        ...prev,
        evolucionSesion: {
          ...expedienteTerapeuticoVacio().evolucionSesion,
          fecha: obtenerFechaPeruHoy(),
        },
      }));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Evoluciones terapéuticas</h1>
          <p className="text-sm text-gray-600 mt-1">
            Seleccione un paciente, revise su expediente (módulos 1-4) y registre sesiones de
            seguimiento evolutivo.
          </p>
        </div>
      </div>

      {(cargando || errorSync) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            errorSync ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-gray-200 bg-gray-50 text-gray-600'
          }`}
        >
          <span>{cargando ? 'Sincronizando pacientes...' : errorSync}</span>
          <button
            type="button"
            onClick={() => void refrescar()}
            className="text-green-700 font-semibold hover:underline"
          >
            Actualizar
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <label className="block space-y-1">
          <span className="text-sm font-semibold text-gray-700">
            Paciente y expediente <span className="text-red-500">*</span>
          </span>
          <div ref={comboRef} className="relative">
            <button
              type="button"
              onClick={() => setComboAbierto((v) => !v)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-white text-left flex items-center justify-between focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
            >
              <span className={busquedaPaciente ? 'text-gray-800' : 'text-gray-400'}>
                {busquedaPaciente || 'Seleccionar paciente...'}
              </span>
              <span className="text-gray-400">▾</span>
            </button>

            {comboAbierto ? (
              <div className="absolute z-30 mt-2 w-full rounded-xl border border-gray-200 bg-white shadow-lg overflow-hidden">
                <div className="p-2 border-b border-gray-100">
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-400">
                      🔍
                    </span>
                    <input
                      autoFocus
                      value={busquedaPaciente}
                      onChange={(e) => setBusquedaPaciente(e.target.value)}
                      placeholder="Buscar por nombre, DNI o código..."
                      className="w-full rounded-lg border border-gray-200 pl-9 pr-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
                    />
                  </div>
                </div>
                <ul className="max-h-64 overflow-y-auto py-1">
                  {opcionesFiltradas.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-gray-400">Sin resultados</li>
                  ) : (
                    opcionesFiltradas.map((o) => (
                      <li key={o.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setHistoriaId(o.id);
                            setBusquedaPaciente(o.label);
                            setComboAbierto(false);
                          }}
                          className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-green-50"
                        >
                          {o.label}
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            ) : null}
          </div>
          <p className="text-xs text-gray-500">
            Puede abrir el combo y buscar con la lupa.
          </p>
        </label>
      </div>

      {historiaSeleccionada ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-gray-800">
                  Seguimiento evolutivo por sesiones
                </h2>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-gray-700 block">
                  Sesiones registradas
                </label>
                <select
                  value={sesionId || '__nueva__'}
                  onChange={(e) => cargarSesion(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-white focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
                >
                  <option value="__nueva__">Nueva sesión</option>
                  {sesionesOrdenadas.map((s, idx) => (
                    <option key={`${s.id}-${idx}`} value={s.id}>
                      {resumenSesion(s, idx)}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500">
                  Este combo se actualiza automáticamente cada vez que agrega una sesión.
                </p>
              </div>

              <EvolucionSeguimientoFields
                value={expediente.evolucionSesion}
                onChange={(patch) =>
                  setExpediente((prev) => ({
                    ...prev,
                    evolucionSesion: { ...prev.evolucionSesion, ...patch },
                  }))
                }
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={guardarSesion}
                  disabled={guardando}
                  className="rounded-xl bg-green-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-green-700 disabled:opacity-60"
                >
                  {guardando ? 'Guardando...' : 'Agregar sesión'}
                </button>
              </div>

              {mensaje ? (
                <p
                  className={`text-sm rounded-xl px-3 py-2 ${
                    mensaje.tipo === 'ok'
                      ? 'bg-green-50 text-green-700 border border-green-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {mensaje.texto}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h3 className="font-semibold text-gray-800">{historiaSeleccionada.paciente}</h3>
              <p className="text-sm text-gray-600 mt-1">DNI: {historiaSeleccionada.dni}</p>
              <p className="text-sm text-gray-600">Historia: {historiaSeleccionada.codigo}</p>
              <p className="text-sm text-gray-600">Terapeuta: {historiaSeleccionada.terapeuta || '—'}</p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Resumen del expediente (módulos 1-4)
              </p>
              <div className="space-y-2 max-h-[24rem] overflow-y-auto pr-1">
                {bloquesResumen.map((b) => (
                  <details key={b.num} className="rounded-lg border border-gray-100 bg-gray-50/60">
                    <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-gray-800 flex items-center justify-between">
                      <span>
                        {b.num}. {b.label}
                      </span>
                      <span className="text-xs text-gray-400">▼</span>
                    </summary>
                    <pre className="px-3 pb-3 text-xs text-gray-600 whitespace-pre-wrap font-sans leading-relaxed">
                      {b.texto.trim() || '— Sin datos —'}
                    </pre>
                  </details>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Asistencia</p>
              <div className="space-y-1">
                {sesionesOrdenadas.length === 0 ? (
                  <p className="text-sm text-gray-400">Sin sesiones registradas.</p>
                ) : (
                  sesionesOrdenadas.map((s, idx) => {
                    const asistio = !!s.asistioSesion;
                    return (
                      <div key={`${s.id}-${idx}`} className="flex items-center justify-between text-sm">
                        <label className="inline-flex items-center gap-2 text-gray-700">
                          <input type="checkbox" checked={asistio} readOnly className="rounded border-gray-300" />
                          <span>Día {idx + 1}</span>
                        </label>
                        <span
                          className={`inline-flex h-3 w-3 rounded-full border ${
                            asistio
                              ? 'bg-green-500 border-green-600'
                              : 'bg-red-50 border-red-500'
                          }`}
                          title={asistio ? 'Asistió' : 'No asistió'}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

