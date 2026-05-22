// app/dashboard/citas/page.tsx
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  fechaHoyPeruStr,
  parseFechaDDMMYYYY,
  type Cita,
} from '@/data/citasMock';
import {
  aplicarTipoDocumentoDesdeMapa,
  consultarPacientePorDocumento,
  etiquetaTipoDocumento,
  extraerIdPacienteDeRespuesta,
  fetchMapaTipoDocumentoPorNumero,
  pacienteRegistradoEnBackend,
  parseTiposDocumentoApi,
  type TipoDocumentoItem,
} from '@/lib/tipoDocumento';
import {
  buildCitaNestPatchCancelar,
  buildCitaNestPostPayload,
  validarCitaInput,
} from '@/lib/citaBd';
import { EspecialidadCombobox } from '@/components/ui/EspecialidadCombobox';
import { PacienteCombobox } from '@/components/ui/PacienteCombobox';
import { useEspecialidadesCatalogo } from '@/hooks/useEspecialidadesCatalogo';
import { usePacientesRegistrados } from '@/hooks/usePacientesRegistrados';
import { medicoAtiendeEspecialidad } from '@/lib/especialidadApi';
import { prioridadDesdeBackend } from '@/lib/citaPrioridad';
import {
  compararPrioridadCita,
  ETIQUETA_PRIORIDAD,
  ESTILO_PRIORIDAD,
  PRIORIDADES_CITA,
  type CitaPrioridad,
} from '@/lib/citaPrioridad';
import { parseCitasApi, parseMedicosApi } from '@/lib/backendSync';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useCitasStore } from '@/store/useCitasStore';
import { useMedicosStore, type Medico } from '@/store/useMedicosStore';

const estadoStyles: Record<string, string> = {
  Confirmada: 'bg-green-100 text-green-700',
  Pendiente: 'bg-yellow-100 text-yellow-700',
  Cancelada: 'bg-red-100 text-red-700',
  Completada: 'bg-blue-100 text-blue-700',
};

const MESES_CORTOS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

function aIsoDate(s: string): string {
  const f = parseFechaDDMMYYYY(s);
  if (!f) return '';
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

function deIsoDate(iso: string): string {
  if (!iso || !iso.includes('-')) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function etiquetaCorta(fecha: string): { dia: string; mes: string } {
  const d = parseFechaDDMMYYYY(fecha);
  if (!d) return { dia: '--', mes: '---' };
  return { dia: String(d.getDate()).padStart(2, '0'), mes: MESES_CORTOS[d.getMonth()] };
}

function ordenarPorProximidad(citas: Cita[]): Cita[] {
  return [...citas].sort((a, b) => {
    const da = parseFechaDDMMYYYY(a.fecha)?.getTime() ?? 0;
    const db = parseFechaDDMMYYYY(b.fecha)?.getTime() ?? 0;
    if (da !== db) return da - db;
    return a.hora.localeCompare(b.hora);
  });
}

/** Cola: emergencia → urgencia → normal, luego fecha y hora. */
function ordenarColaPendientes(citas: Cita[]): Cita[] {
  return [...citas].sort((a, b) => {
    const p = compararPrioridadCita(a.prioridad ?? 'normal', b.prioridad ?? 'normal');
    if (p !== 0) return p;
    const da = parseFechaDDMMYYYY(a.fecha)?.getTime() ?? 0;
    const db = parseFechaDDMMYYYY(b.fecha)?.getTime() ?? 0;
    if (da !== db) return da - db;
    return a.hora.localeCompare(b.hora);
  });
}

function PrioridadBadge({ prioridad }: { prioridad: CitaPrioridad }) {
  return (
    <span
      className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${ESTILO_PRIORIDAD[prioridad]}`}
    >
      {ETIQUETA_PRIORIDAD[prioridad]}
    </span>
  );
}

function parseFechaHoraCita(cita: Cita): Date | null {
  const fecha = parseFechaDDMMYYYY(cita.fecha);
  if (!fecha) return null;
  const [hhRaw, mmRaw] = cita.hora.split(':');
  const hh = Number.parseInt(hhRaw ?? '', 10);
  const mm = Number.parseInt(mmRaw ?? '', 10);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), hh, mm, 0, 0);
}

function tiempoEsperaCola(cita: Cita): string {
  const turno = parseFechaHoraCita(cita);
  if (!turno) return 'Sin hora';
  const ahora = new Date();
  const diffMs = ahora.getTime() - turno.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin <= 0) return 'Aun no inicia';
  const horas = Math.floor(diffMin / 60);
  const minutos = diffMin % 60;
  if (horas <= 0) return `${minutos} min en espera`;
  return `${horas} h ${minutos} min en espera`;
}

type NuevaCitaForm = {
  /** DNI normalizado (clave del combobox). */
  pacienteKey: string;
  pacienteBackendId: string;
  paciente: string;
  tipoDocumento: string;
  tipoDocumentoId: number;
  dni: string;
  especialidadId: string;
  medicoBackendId: string;
  fechaIso: string;
  hora: string;
  terapeuta: string;
  prioridad: CitaPrioridad;
  notas: string;
};

const NUEVA_CITA_INICIAL: NuevaCitaForm = {
  pacienteKey: '',
  pacienteBackendId: '',
  paciente: '',
  tipoDocumento: 'DNI',
  tipoDocumentoId: 1,
  dni: '',
  especialidadId: '',
  medicoBackendId: '',
  fechaIso: '',
  hora: '',
  terapeuta: '',
  prioridad: 'normal',
  notas: '',
};

function etiquetaAreaEspecialidad(cita: { areaClinica: string; especialidad?: string }): string {
  const area = cita.areaClinica.trim();
  const esp = (cita.especialidad ?? '').trim();
  if (area && esp && area !== esp) return `${area} · ${esp}`;
  return esp || area || '—';
}

function nombreMedico(m: Medico): string {
  return `${m.nombres} ${m.apellidos}`.trim();
}

function StatIcon({ tipo }: { tipo: 'hoy' | 'confirmadas' | 'pendientes' | 'canceladas' | 'completadas' }) {
  if (tipo === 'hoy') {
    return (
      <svg className="h-6 w-6 text-green-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    );
  }
  if (tipo === 'confirmadas') {
    return (
      <svg className="h-6 w-6 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    );
  }
  if (tipo === 'pendientes') {
    return (
      <svg className="h-6 w-6 text-yellow-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  }
  if (tipo === 'canceladas') {
    return (
      <svg className="h-6 w-6 text-red-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    );
  }
  return (
    <svg className="h-6 w-6 text-blue-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}

export default function CitasPage() {
  const router = useRouter();
  const citas = useCitasStore((s) => s.citas);
  const setCitas = useCitasStore((s) => s.setCitas);
  const addCita = useCitasStore((s) => s.addCita);
  const updateCita = useCitasStore((s) => s.updateCita);
  const historias = useHistoriasStore((s) => s.historias);
  const addHistoria = useHistoriasStore((s) => s.addHistoria);
  const [filtroEstado, setFiltroEstado] = useState<string>('Todos');
  const [filtroPrioridad, setFiltroPrioridad] = useState<'Todas' | CitaPrioridad>('Todas');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editando, setEditando] = useState<{ fechaIso: string; hora: string } | null>(null);

  const [mostrarNuevaCita, setMostrarNuevaCita] = useState(false);
  const [errorNuevaCita, setErrorNuevaCita] = useState('');
  const [dniPendienteHistoria, setDniPendienteHistoria] = useState('');
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [guardandoCita, setGuardandoCita] = useState(false);
  const [confirmandoCitaId, setConfirmandoCitaId] = useState<number | null>(null);
  const [errorConfirmacionCita, setErrorConfirmacionCita] = useState('');
  const [mostrarCancelarCita, setMostrarCancelarCita] = useState(false);
  const [motivoCancelacion, setMotivoCancelacion] = useState('');
  const [errorCancelacion, setErrorCancelacion] = useState('');
  const [cancelandoCita, setCancelandoCita] = useState(false);
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumentoItem[]>([]);
  const [cargandoTipos, setCargandoTipos] = useState(false);
  const [nuevaCita, setNuevaCita] = useState<NuevaCitaForm>(NUEVA_CITA_INICIAL);
  const { items: especialidades, cargando: cargandoEspecialidades } = useEspecialidadesCatalogo();
  const {
    items: pacientesRegistrados,
    cargando: cargandoPacientes,
    error: errorPacientes,
    refrescar: refrescarPacientes,
  } = usePacientesRegistrados(tiposDocumento);
  const medicos = useMedicosStore((s) => s.medicos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);
  const medicosActivos = useMemo(
    () => medicos.filter((m) => m.estado === 'Activo'),
    [medicos]
  );

  const especialidadSeleccionada = useMemo(
    () => especialidades.find((e) => e.id === nuevaCita.especialidadId) ?? null,
    [especialidades, nuevaCita.especialidadId]
  );

  const medicosDisponibles = useMemo(() => {
    if (!especialidadSeleccionada) return [];
    return medicosActivos.filter((m) => medicoAtiendeEspecialidad(m.especialidad, especialidadSeleccionada));
  }, [medicosActivos, especialidadSeleccionada]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/medico', { method: 'GET', cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const body = await res.json().catch(() => []);
        if (!cancelled) {
          const actuales = useMedicosStore.getState().medicos;
          setMedicos(parseMedicosApi(body, actuales));
        }
      } catch {
        /* lista manual si el backend no responde */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setMedicos]);

  useEffect(() => {
    let cancelled = false;
    setCargandoTipos(true);
    (async () => {
      try {
        const urls = [
          '/api/tablas-maestras/tipo-documento/activos',
          '/api/tablas-maestras/tipo-documento',
        ];
        let lista: TipoDocumentoItem[] = [];
        for (const url of urls) {
          const res = await fetch(url, { method: 'GET', cache: 'no-store' });
          if (!res.ok) continue;
          const body = await res.json().catch(() => []);
          lista = parseTiposDocumentoApi(body);
          if (lista.length > 0) break;
        }
        if (cancelled || lista.length === 0) return;
        setTiposDocumento(lista);
        const dniTipo = lista.find((t) => t.codigo === 'DNI') ?? lista[0];
        setNuevaCita((prev) => ({
          ...prev,
          tipoDocumento: dniTipo.codigo,
          tipoDocumentoId: dniTipo.id,
        }));
      } catch {
        /* mantener DNI por defecto */
      } finally {
        if (!cancelled) setCargandoTipos(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const [pacientesPorDoc, setPacientesPorDoc] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const cargar = async () => {
      try {
        const [citaRes, mapaDoc] = await Promise.all([
          fetch('/api/cita', { method: 'GET', cache: 'no-store' }),
          fetchMapaTipoDocumentoPorNumero(),
        ]);

        if (!cancelled) setPacientesPorDoc(mapaDoc);

        if (!citaRes.ok) return;
        const body = await citaRes.json().catch(() => []);
        const parsed = aplicarTipoDocumentoDesdeMapa(parseCitasApi(body), mapaDoc);
        if (cancelled) return;
        setCitas(parsed);
      } catch {
        // fallback: mantener store local
      }
    };
    void cargar();
    return () => {
      cancelled = true;
    };
  }, [setCitas]);

  const selectedCita = useMemo(
    () => citas.find((c) => c.id === selectedId) ?? null,
    [citas, selectedId]
  );

  const estados = ['Todos', 'Confirmada', 'Pendiente', 'Completada', 'Cancelada'];

  const metricas = useMemo(() => {
    const hoyStr = fechaHoyPeruStr();
    return {
      hoy: citas.filter((c) => c.fecha === hoyStr).length,
      confirmadas: citas.filter((c) => c.estado === 'Confirmada').length,
      pendientes: citas.filter((c) => c.estado === 'Pendiente').length,
      canceladas: citas.filter((c) => c.estado === 'Cancelada').length,
      completadas: citas.filter((c) => c.estado === 'Completada').length,
    };
  }, [citas]);

  /** Cola de atención: todas las citas pendientes, sin depender de los filtros de la tabla. */
  const colaPendientes = useMemo(() => {
    const pendientes = citas.filter((c) => c.estado === 'Pendiente');
    return ordenarColaPendientes(pendientes);
  }, [citas]);

  const numeroColaById = useMemo(() => {
    const map = new Map<number, number>();
    colaPendientes.forEach((c, i) => map.set(c.id, i + 1));
    return map;
  }, [colaPendientes]);

  const top5Proximas = useMemo(() => {
    const hoy = parseFechaDDMMYYYY(fechaHoyPeruStr());
    const idsEnCola = new Set(colaPendientes.map((c) => c.id));
    const mostrarColaEnTabla = filtroEstado === 'Todos' || filtroEstado === 'Pendiente';

    const futurasOhoy = citas.filter((c) => {
      if (idsEnCola.has(c.id)) return false;
      const f = parseFechaDDMMYYYY(c.fecha);
      if (!f) return true;
      if (!hoy) return true;
      return f.getTime() >= hoy.getTime();
    });
    let base =
      filtroEstado === 'Todos' ? futurasOhoy : futurasOhoy.filter((c) => c.estado === filtroEstado);
    if (filtroPrioridad !== 'Todas') {
      base = base.filter((c) => c.prioridad === filtroPrioridad);
    }
    const prefijo = mostrarColaEnTabla ? colaPendientes : [];
    return [...prefijo, ...ordenarColaPendientes(base)].slice(0, 25);
  }, [citas, colaPendientes, filtroEstado, filtroPrioridad]);

  const proximasDelPaciente = useMemo(() => {
    if (!selectedCita) return [];
    return ordenarPorProximidad(
      citas.filter((c) => c.dni === selectedCita.dni && c.id !== selectedCita.id)
    ).slice(0, 6);
  }, [citas, selectedCita]);

  const abrirEdicion = () => {
    if (!selectedCita) return;
    setEditando({
      fechaIso: aIsoDate(selectedCita.fecha),
      hora: selectedCita.hora,
    });
  };

  const cancelarEdicion = () => setEditando(null);

  const guardarEdicion = () => {
    if (!selectedCita || !editando) return;
    const nuevaFecha = deIsoDate(editando.fechaIso);
    if (!nuevaFecha || !editando.hora) return;
    updateCita(selectedCita.id, { fecha: nuevaFecha, hora: editando.hora });
    setEditando(null);
  };

  const ocupacionEsteDia = useMemo(() => {
    if (!editando?.fechaIso) return [];
    const fechaTarget = deIsoDate(editando.fechaIso);
    return citas
      .filter((c) => c.fecha === fechaTarget && c.id !== selectedCita?.id)
      .sort((a, b) => a.hora.localeCompare(b.hora));
  }, [citas, editando, selectedCita]);

  const aplicarPacienteSeleccionado = (p: {
    key: string;
    backendId: string | null;
    nombreCompleto: string;
    dni: string;
    tipoDocumento: string;
    tipoDocumentoId: number | null;
  }) => {
    const tipoId =
      p.tipoDocumentoId ??
      tiposDocumento.find((t) => t.codigo === p.tipoDocumento)?.id ??
      nuevaCita.tipoDocumentoId;
    setNuevaCita((prev) => ({
      ...prev,
      pacienteKey: p.key,
      pacienteBackendId: p.backendId ?? '',
      paciente: p.nombreCompleto,
      dni: p.dni,
      tipoDocumento: p.tipoDocumento,
      tipoDocumentoId: tipoId,
    }));
    setErrorNuevaCita('');
    setDniPendienteHistoria('');
  };

  /** Paso 1: validar campos y abrir el modal de confirmación. */
  const solicitarConfirmacionCita = () => {
    if (!nuevaCita.pacienteKey.trim() || !nuevaCita.paciente.trim()) {
      setErrorNuevaCita('Seleccione un paciente registrado en la pestaña Pacientes.');
      return;
    }
    const errorValidacion = validarCitaInput({
      dniPaciente: nuevaCita.dni,
      especialidadId: nuevaCita.especialidadId.trim() || null,
      doctorEspecialista: nuevaCita.terapeuta,
      fechaCita: nuevaCita.fechaIso,
      horaCita: nuevaCita.hora,
      notas: nuevaCita.notas,
    });
    if (errorValidacion) {
      setErrorNuevaCita(errorValidacion);
      setDniPendienteHistoria('');
      return;
    }
    setErrorNuevaCita('');
    setDniPendienteHistoria('');
    setMostrarConfirmacion(true);
  };

  /** Paso 2: confirmar en el modal y persistir la cita en backend + store. */
  const confirmarYGuardarCita = async () => {
    if (guardandoCita) return;
    setGuardandoCita(true);
    const dni = nuevaCita.dni.trim();
    let tipoDocumentoFinal = nuevaCita.tipoDocumento;
    let tipoDocumentoIdFinal = nuevaCita.tipoDocumentoId;
    let mapaActualizado = pacientesPorDoc;

    try {
      let pacienteId = nuevaCita.pacienteBackendId.trim() || null;

      if (!pacienteId) {
        const registrado = await pacienteRegistradoEnBackend(dni, {
          codigoDoc: nuevaCita.tipoDocumento,
          tipoDocumentoId: nuevaCita.tipoDocumentoId,
        });
        if (!registrado) {
          setErrorNuevaCita(
            'No encontramos este documento en el sistema. Regístrelo en Pacientes o Historias Clínicas antes de agendar.'
          );
          setDniPendienteHistoria(dni);
          setMostrarConfirmacion(false);
          return;
        }

        mapaActualizado = await fetchMapaTipoDocumentoPorNumero();
        setPacientesPorDoc(mapaActualizado);
        const codigoReal = mapaActualizado[dni] || pacientesPorDoc[dni] || '';

        tipoDocumentoFinal = nuevaCita.tipoDocumento;
        tipoDocumentoIdFinal = nuevaCita.tipoDocumentoId;
        if (codigoReal && codigoReal !== nuevaCita.tipoDocumento.toUpperCase()) {
          const tipo = tiposDocumento.find((t) => t.codigo === codigoReal);
          if (tipo) {
            tipoDocumentoFinal = tipo.codigo;
            tipoDocumentoIdFinal = tipo.id;
          }
        }

        const consultaPac = await consultarPacientePorDocumento(
          tipoDocumentoFinal,
          dni,
          tipoDocumentoIdFinal
        );
        pacienteId = consultaPac.existe ? extraerIdPacienteDeRespuesta(consultaPac.data) : null;
      }

      if (!pacienteId) {
        setErrorNuevaCita(
          'No se obtuvo el ID del paciente en el servidor. Vuelva a seleccionarlo en el listado o regístrelo en Pacientes.'
        );
        setMostrarConfirmacion(false);
        return;
      }

      const payload = buildCitaNestPostPayload({
        pacienteId,
        especialidadId: nuevaCita.especialidadId.trim() || null,
        doctorEspecialista: nuevaCita.terapeuta,
        medicoBackendId: nuevaCita.medicoBackendId,
        fechaCita: nuevaCita.fechaIso,
        horaCita: nuevaCita.hora,
        estado: 'PROGRAMADA',
        prioridad: nuevaCita.prioridad,
        notas: nuevaCita.notas,
      });
      if (!payload) {
        setErrorNuevaCita('Datos incompletos para crear la cita.');
        setMostrarConfirmacion(false);
        return;
      }
      const res = await fetch('/api/cita', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const msg =
          typeof (errJson as { message?: unknown })?.message === 'string'
            ? (errJson as { message: string }).message
            : `No se pudo registrar la cita en el servidor (código ${res.status}).`;
        setErrorNuevaCita(msg);
        setMostrarConfirmacion(false);
        return;
      }
      const createdBody = await res.json().catch(() => null);
      const creadaDesdePost = aplicarTipoDocumentoDesdeMapa(
        parseCitasApi(createdBody),
        mapaActualizado
      )[0];
      const listRes = await fetch('/api/cita', { method: 'GET', cache: 'no-store' });
      if (listRes.ok) {
        const listBody = await listRes.json().catch(() => []);
        let parsed = aplicarTipoDocumentoDesdeMapa(parseCitasApi(listBody), mapaActualizado);
        if (creadaDesdePost) {
          const yaEsta = parsed.some(
            (c) =>
              (c.backendId && c.backendId === creadaDesdePost.backendId) ||
              (c.dni === creadaDesdePost.dni &&
                c.fecha === creadaDesdePost.fecha &&
                c.hora === creadaDesdePost.hora &&
                c.estado === 'Pendiente')
          );
          if (!yaEsta) parsed = [...parsed, creadaDesdePost];
        }
        setCitas(parsed);
        const enCola = parsed.filter((c) => c.estado === 'Pendiente');
        const seleccion =
          creadaDesdePost ??
          enCola.find(
            (c) =>
              c.dni === dni &&
              c.fecha === deIsoDate(nuevaCita.fechaIso) &&
              c.hora === nuevaCita.hora
          ) ??
          enCola[enCola.length - 1] ??
          parsed[parsed.length - 1];
        if (seleccion) setSelectedId(seleccion.id);
      } else if (creadaDesdePost) {
        addCita(creadaDesdePost);
        setSelectedId(creadaDesdePost.id);
      } else {
        const nextId = (citas.length ? Math.max(...citas.map((c) => c.id)) : 0) + 1;
        const espNombre = especialidadSeleccionada?.nombre ?? 'General';
        addCita({
          id: nextId,
          paciente: nuevaCita.paciente,
          tipoDocumento: tipoDocumentoFinal,
          dni,
          areaClinica: espNombre,
          especialidad: espNombre,
          especialidadId: payload.especialidad_id,
          fecha: deIsoDate(nuevaCita.fechaIso),
          hora: nuevaCita.hora,
          estado: 'Pendiente',
          prioridad: prioridadDesdeBackend(payload.prioridad),
          terapeuta: nuevaCita.terapeuta,
          notas: nuevaCita.notas,
        });
        setSelectedId(nextId);
      }
      setMostrarNuevaCita(false);
      setMostrarConfirmacion(false);
      setErrorNuevaCita('');
      setDniPendienteHistoria('');
      setNuevaCita({
        ...NUEVA_CITA_INICIAL,
        tipoDocumento: tipoDocumentoFinal,
        tipoDocumentoId: tipoDocumentoIdFinal,
      });
    } catch {
      setErrorNuevaCita('No se pudo registrar la cita. Intenta nuevamente.');
      setMostrarConfirmacion(false);
    } finally {
      setGuardandoCita(false);
    }
  };

  /** Abre Historias → 1. Consulta con DNI y datos de la cita (paciente ya registrado en Pacientes). */
  const irASeguimientoClinico = (cita: Cita) => {
    const dniRaw = cita.dni.trim();
    const dni = dniRaw.replace(/\D/g, '') || dniRaw;
    if (!dni) {
      setErrorConfirmacionCita('La cita no tiene documento del paciente. Edite la cita o regístrelo en Pacientes.');
      return;
    }

    const tipoDoc = (cita.tipoDocumento?.trim() || pacientesPorDoc[dni] || 'DNI').toUpperCase();
    const params = new URLSearchParams();
    params.set('dni', dni);
    params.set('tipoDoc', tipoDoc);
    params.set('fromCita', '1');

    const notas = (cita.notas || '').trim();
    if (notas && notas !== '-') {
      params.set('motivoConsulta', notas);
    }
    const esp = (cita.areaClinica || cita.especialidad || '').trim();
    if (esp) params.set('especialidadCita', esp);
    const medico = (cita.terapeuta || '').trim();
    if (medico && medico !== 'Sin asignar') params.set('terapeuta', medico);
    if (cita.backendId) params.set('citaId', cita.backendId);

    const nombrePac =
      cita.paciente.trim() && !cita.paciente.includes('[object')
        ? cita.paciente.trim()
        : '';
    if (nombrePac) params.set('nombrePaciente', nombrePac);

    router.push(`/dashboard/historias-clinicas/nueva?${params.toString()}`);
  };

  /**
   * Inicia seguimiento sin marcar la cita como atendida/completada en BD.
   * La cita pasa a Completada solo tras guardar la consulta en Historias Clínicas.
   */
  const aceptarCitaYAbrirSeguimiento = async (cita: Cita) => {
    if (confirmandoCitaId === cita.id) return;
    setErrorConfirmacionCita('');
    setConfirmandoCitaId(cita.id);
    try {
      if (cita.estado === 'Pendiente') {
        updateCita(cita.id, { estado: 'Confirmada' });
      }
      irASeguimientoClinico(cita);
    } finally {
      setConfirmandoCitaId(null);
    }
  };

  const abrirModalCancelar = () => {
    setMotivoCancelacion('');
    setErrorCancelacion('');
    setMostrarCancelarCita(true);
  };

  const ejecutarCancelacionCita = async () => {
    if (!selectedCita || cancelandoCita) return;
    const motivo = motivoCancelacion.trim();
    if (motivo.length < 5) {
      setErrorCancelacion('Indica el motivo de cancelación (mínimo 5 caracteres).');
      return;
    }
    setCancelandoCita(true);
    setErrorCancelacion('');
    const payload = buildCitaNestPatchCancelar(motivo, selectedCita.notas);
    try {
      if (selectedCita.backendId) {
        const res = await fetch(`/api/cita/${encodeURIComponent(selectedCita.backendId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok && res.status !== 404 && res.status !== 405) {
          const err = await res.json().catch(() => ({}));
          const msg =
            typeof (err as { message?: unknown })?.message === 'string'
              ? (err as { message: string }).message
              : `No se pudo cancelar la cita en el servidor (${res.status}).`;
          setErrorCancelacion(msg);
          setCancelandoCita(false);
          return;
        }
      }
      updateCita(selectedCita.id, {
        estado: 'Cancelada',
        motivoCancelacion: motivo,
        notas: payload.observaciones ?? selectedCita.notas,
      });
      setMostrarCancelarCita(false);
      setMotivoCancelacion('');
    } catch {
      setErrorCancelacion('No se pudo cancelar la cita. Intenta nuevamente.');
    } finally {
      setCancelandoCita(false);
    }
  };

  const puedeCancelarCita =
    selectedCita != null &&
    (selectedCita.estado === 'Pendiente' || selectedCita.estado === 'Confirmada');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Gestión de Citas</h1>
          <p className="text-sm text-gray-500 mt-1">
            Vista resumen: las <strong>5 citas más próximas</strong> aparecen abajo. Selecciona una para ver el detalle y reprogramarla.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setMostrarNuevaCita((v) => {
              if (!v) void refrescarPacientes();
              return !v;
            });
            if (mostrarNuevaCita) {
              setNuevaCita(NUEVA_CITA_INICIAL);
              setErrorNuevaCita('');
              setDniPendienteHistoria('');
            }
          }}
          className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm shrink-0"
        >
          + Nueva Cita
        </button>
      </div>

      {mostrarNuevaCita && (
        <div className="bg-white rounded-2xl border border-green-200 shadow-sm p-5 space-y-4 animate-tab-in">
          <h3 className="text-sm font-semibold text-gray-700">Registrar nueva cita (entra como pendiente en cola)</h3>
          {errorNuevaCita && (
            <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorNuevaCita}
              {dniPendienteHistoria && (
                <div>
                  <Link
                    href={`/dashboard/historias-clinicas/nueva?dni=${encodeURIComponent(dniPendienteHistoria)}`}
                    className="font-semibold text-red-700 underline hover:text-red-900"
                  >
                    Ir a Historias Clínicas para registrar DNI {dniPendienteHistoria}
                  </Link>
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2 lg:col-span-3 space-y-2">
              <PacienteCombobox
                required
                items={pacientesRegistrados}
                cargando={cargandoPacientes}
                valueKey={nuevaCita.pacienteKey}
                onChange={(p) => {
                  if (!p) {
                    setNuevaCita((prev) => ({
                      ...prev,
                      pacienteKey: '',
                      pacienteBackendId: '',
                      paciente: '',
                      dni: '',
                    }));
                    return;
                  }
                  aplicarPacienteSeleccionado(p);
                }}
                hint="Listado sincronizado con Pacientes (admisión + tabla paciente + historias)."
              />
              {errorPacientes ? (
                <p className="text-xs text-amber-700">{errorPacientes}</p>
              ) : null}
              {nuevaCita.pacienteKey ? (
                <div className="flex flex-wrap gap-4 rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2 text-sm">
                  <span>
                    <span className="text-gray-500">Nombre: </span>
                    <span className="font-medium text-gray-800">{nuevaCita.paciente}</span>
                  </span>
                  <span>
                    <span className="text-gray-500">Documento: </span>
                    <span className="font-mono text-gray-800">
                      {nuevaCita.tipoDocumento} {nuevaCita.dni}
                    </span>
                  </span>
                </div>
              ) : null}
            </div>
            <div className="md:col-span-2">
              <EspecialidadCombobox
                mode="id"
                label="Especialidad"
                required
                items={especialidades}
                cargando={cargandoEspecialidades}
                usarCatalogoExterno
                valueId={nuevaCita.especialidadId}
                onChange={(id) => {
                  setNuevaCita((prev) => ({
                    ...prev,
                    especialidadId: id,
                    terapeuta: '',
                    medicoBackendId: '',
                  }));
                  setErrorNuevaCita('');
                  setDniPendienteHistoria('');
                }}
                placeholder="Buscar especialidad (ej. Neurología)…"
              />
            </div>
            <label className="block space-y-1 md:col-span-2">
              <span className="text-xs font-semibold text-gray-600">Doctor disponible *</span>
              {!nuevaCita.especialidadId ? (
                <p className="text-xs text-gray-500 py-2">Primero elige una especialidad.</p>
              ) : medicosDisponibles.length > 0 ? (
                <select
                  value={nuevaCita.medicoBackendId || nuevaCita.terapeuta}
                  onChange={(e) => {
                    const valor = e.target.value;
                    const medico = medicosDisponibles.find(
                      (m) => (m.backendId ?? String(m.id)) === valor || nombreMedico(m) === valor
                    );
                    setNuevaCita((prev) => ({
                      ...prev,
                      medicoBackendId: medico?.backendId ?? '',
                      terapeuta: medico ? nombreMedico(medico) : valor,
                    }));
                    setErrorNuevaCita('');
                    setDniPendienteHistoria('');
                  }}
                  className="w-full rounded-xl border-gray-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Seleccionar médico…</option>
                  {medicosDisponibles.map((m) => (
                    <option key={m.backendId ?? m.id} value={m.backendId ?? nombreMedico(m)}>
                      {nombreMedico(m)}
                      {m.cmp && m.cmp !== '—' ? ` · CMP ${m.cmp}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  No hay médicos activos registrados para {especialidadSeleccionada?.nombre}. Regístralos en
                  Médicos con esa especialidad.
                </p>
              )}
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-gray-600">Fecha *</span>
              <input
                type="date"
                value={nuevaCita.fechaIso}
                onChange={(e) => setNuevaCita({ ...nuevaCita, fechaIso: e.target.value })}
                onInput={() => {
                  setErrorNuevaCita('');
                  setDniPendienteHistoria('');
                }}
                className="w-full rounded-xl border-gray-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-gray-600">Hora *</span>
              <input
                type="time"
                value={nuevaCita.hora}
                onChange={(e) => setNuevaCita({ ...nuevaCita, hora: e.target.value })}
                onInput={() => {
                  setErrorNuevaCita('');
                  setDniPendienteHistoria('');
                }}
                className="w-full rounded-xl border-gray-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-gray-600">Prioridad de atención *</span>
              <select
                value={nuevaCita.prioridad}
                onChange={(e) =>
                  setNuevaCita({
                    ...nuevaCita,
                    prioridad: e.target.value as CitaPrioridad,
                  })
                }
                className="w-full rounded-xl border-gray-200 px-3 py-2 text-sm bg-white"
              >
                {PRIORIDADES_CITA.map((p) => (
                  <option key={p} value={p}>
                    {ETIQUETA_PRIORIDAD[p]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 md:col-span-2 lg:col-span-3">
              <span className="text-xs font-semibold text-gray-600">Notas</span>
              <input
                placeholder="Motivo u observaciones de la cita"
                value={nuevaCita.notas}
                onChange={(e) => setNuevaCita({ ...nuevaCita, notas: e.target.value })}
                onInput={() => {
                  setErrorNuevaCita('');
                  setDniPendienteHistoria('');
                }}
                className="w-full rounded-xl border-gray-200 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setMostrarNuevaCita(false);
                setErrorNuevaCita('');
                setDniPendienteHistoria('');
              }}
              className="px-4 py-2 rounded-xl text-sm border border-gray-200 bg-white hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={solicitarConfirmacionCita}
              className="px-4 py-2 rounded-xl text-sm bg-green-600 text-white hover:bg-green-700"
            >
              Revisar y guardar
            </button>
          </div>
        </div>
      )}

      {mostrarConfirmacion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-gray-100">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-green-100 text-green-700">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </span>
              <div>
                <h3 className="text-sm font-semibold text-gray-800">Confirmar registro de cita</h3>
                <p className="text-xs text-gray-500">Verifica los datos antes de guardar para evitar errores.</p>
              </div>
            </div>
            <div className="px-5 py-4 space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-2">
                <p className="text-xs text-gray-500">Paciente</p>
                <p className="col-span-2 font-medium text-gray-800">{nuevaCita.paciente}</p>
                <p className="text-xs text-gray-500">Documento</p>
                <p className="col-span-2 font-mono text-gray-800">
                  {nuevaCita.tipoDocumento} {nuevaCita.dni}
                </p>
                <p className="text-xs text-gray-500">Especialidad</p>
                <p className="col-span-2 text-gray-800">
                  {especialidadSeleccionada?.nombre ?? '—'}
                </p>
                <p className="text-xs text-gray-500">Doctor</p>
                <p className="col-span-2 text-gray-800">{nuevaCita.terapeuta}</p>
                <p className="text-xs text-gray-500">Fecha</p>
                <p className="col-span-2 text-gray-800">{deIsoDate(nuevaCita.fechaIso) || nuevaCita.fechaIso}</p>
                <p className="text-xs text-gray-500">Hora</p>
                <p className="col-span-2 text-gray-800">{nuevaCita.hora}</p>
                <p className="text-xs text-gray-500">Prioridad</p>
                <p className="col-span-2">
                  <PrioridadBadge prioridad={nuevaCita.prioridad} />
                </p>
                {nuevaCita.notas.trim() && (
                  <>
                    <p className="text-xs text-gray-500">Notas</p>
                    <p className="col-span-2 text-gray-700">{nuevaCita.notas}</p>
                  </>
                )}
              </div>
            </div>
            <div className="px-5 py-4 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMostrarConfirmacion(false)}
                disabled={guardandoCita}
                className="px-4 py-2 rounded-xl text-sm border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Volver a editar
              </button>
              <button
                type="button"
                onClick={() => void confirmarYGuardarCita()}
                disabled={guardandoCita}
                className="px-4 py-2 rounded-xl text-sm bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
              >
                {guardandoCita ? 'Guardando…' : 'Confirmar y guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stats Cards (5) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Citas hoy', value: String(metricas.hoy), tipo: 'hoy' as const, bg: 'from-green-50 to-green-100/50', textColor: 'text-green-700' },
          { label: 'Confirmadas', value: String(metricas.confirmadas), tipo: 'confirmadas' as const, bg: 'from-emerald-50 to-emerald-100/50', textColor: 'text-emerald-700' },
          { label: 'Pendientes', value: String(metricas.pendientes), tipo: 'pendientes' as const, bg: 'from-yellow-50 to-yellow-100/50', textColor: 'text-yellow-700' },
          { label: 'Canceladas', value: String(metricas.canceladas), tipo: 'canceladas' as const, bg: 'from-red-50 to-red-100/50', textColor: 'text-red-700' },
          { label: 'Completadas', value: String(metricas.completadas), tipo: 'completadas' as const, bg: 'from-blue-50 to-blue-100/50', textColor: 'text-blue-700' },
        ].map((stat, i) => (
          <div key={i} className={`bg-gradient-to-br ${stat.bg} border border-gray-100 rounded-2xl p-4 shadow-sm`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
                <p className={`text-2xl font-bold mt-1 ${stat.textColor}`}>{stat.value}</p>
              </div>
              <span className="text-2xl">
                <StatIcon tipo={stat.tipo} />
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Sistema de colas */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h3 className="font-semibold text-gray-700 text-sm">Sistema de colas (Pendientes)</h3>
            <p className="text-xs text-gray-400 mt-1">
              Orden: emergencia → urgencia → normal, luego fecha y hora.
            </p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm font-semibold">
            En cola: {colaPendientes.length}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
          {colaPendientes.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className="text-left rounded-xl border border-gray-200 px-3 py-2 hover:border-green-300 hover:bg-green-50/40"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-gray-400">Turno #{i + 1}</p>
                <PrioridadBadge prioridad={c.prioridad ?? 'normal'} />
              </div>
              <p className="text-sm font-medium text-gray-700 truncate">{c.paciente}</p>
              <p className="text-xs text-gray-500 font-mono">{c.tipoDocumento || 'DNI'}: {c.dni}</p>
              <p className="text-xs text-blue-700 font-medium">{etiquetaAreaEspecialidad(c)}</p>
              <p className="text-xs text-gray-500">{c.fecha} · {c.hora}</p>
              <p className="text-xs font-semibold text-amber-700">{tiempoEsperaCola(c)}</p>
            </button>
          ))}
          {colaPendientes.length === 0 && (
            <p className="text-sm text-gray-400 md:col-span-3">No hay citas pendientes en cola.</p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider mr-1">Estado</span>
          {estados.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setFiltroEstado(e)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                filtroEstado === e
                  ? 'bg-green-600 text-white shadow-md'
                  : 'bg-white text-gray-600 border border-gray-200 hover:border-green-300 hover:text-green-700'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider mr-1">Prioridad</span>
          {(['Todas', ...PRIORIDADES_CITA] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setFiltroPrioridad(p)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                filtroPrioridad === p
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'bg-white text-gray-600 border border-gray-200 hover:border-slate-400'
              }`}
            >
              {p === 'Todas' ? 'Todas' : ETIQUETA_PRIORIDAD[p]}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left - Table */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80">
                <tr className="text-gray-500 text-xs uppercase tracking-wider">
                  <th className="p-4 text-left font-medium">Paciente</th>
                  <th className="p-4 text-left font-medium">Prioridad</th>
                  <th className="p-4 text-left font-medium">Especialidad</th>
                  <th className="p-4 text-left font-medium">Fecha</th>
                  <th className="p-4 text-left font-medium">Hora</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                  <th className="p-4 text-left font-medium">Cola</th>
                  <th className="p-4 text-left font-medium">Acción</th>
                </tr>
              </thead>
              <tbody>
                {top5Proximas.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-gray-400 text-sm">
                      No hay citas próximas que coincidan con el filtro.
                    </td>
                  </tr>
                ) : (
                  top5Proximas.map((cita) => {
                    const hc = historias.find((h) => h.dni === cita.dni);
                    const turno = numeroColaById.get(cita.id);
                    return (
                      <tr
                        key={cita.id}
                        className={`border-t border-gray-50 hover:bg-green-50/30 transition-colors cursor-pointer ${
                          selectedId === cita.id ? 'bg-green-50/50' : ''
                        }`}
                        onClick={() => {
                          setSelectedId(cita.id);
                          setEditando(null);
                        }}
                      >
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-xs font-bold text-green-700">
                              {cita.paciente.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-medium text-gray-700">{cita.paciente}</span>
                              {hc && (
                                <Link
                                  href={`/dashboard/historias-clinicas/${hc.id}/seguimiento/nuevo`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[11px] text-green-700 hover:underline font-mono"
                                >
                                  {hc.codigo}
                                </Link>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <PrioridadBadge prioridad={cita.prioridad ?? 'normal'} />
                        </td>
                        <td className="p-4 text-gray-600 text-xs">{etiquetaAreaEspecialidad(cita)}</td>
                        <td className="p-4 text-gray-600">{cita.fecha}</td>
                        <td className="p-4 text-gray-600 font-medium">{cita.hora}</td>
                        <td className="p-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[cita.estado]}`}>
                            {cita.estado}
                          </span>
                        </td>
                        <td className="p-4 text-gray-700 text-xs font-semibold">
                          {turno ? `#${turno}` : '—'}
                        </td>
                        <td className="p-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedId(cita.id);
                              setEditando(null);
                            }}
                            className="text-green-600 hover:text-green-800 text-xs font-medium hover:underline"
                          >
                            Ver detalle
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          {selectedCita ? (
            <>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <h3 className="font-semibold text-gray-700">Detalle de cita</h3>
                  <div className="flex items-center gap-2">
                    <PrioridadBadge prioridad={selectedCita.prioridad ?? 'normal'} />
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedCita.estado]}`}>
                      {selectedCita.estado}
                    </span>
                  </div>
                </div>

                {selectedCita.estado === 'Pendiente' && (
                  <div className="mb-4 rounded-xl border border-yellow-200 bg-yellow-50 px-3 py-2 text-sm text-yellow-800 font-semibold">
                    Turno en cola: #{numeroColaById.get(selectedCita.id) ?? '—'} · {tiempoEsperaCola(selectedCita)}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Paciente</p>
                    <p className="text-sm font-medium text-gray-700">{selectedCita.paciente}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Documento</p>
                    <p className="text-sm font-mono font-semibold text-gray-700">
                      {selectedCita.tipoDocumento || 'DNI'}: {selectedCita.dni}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Fecha</p>
                      <p className="text-sm font-medium text-gray-700">{selectedCita.fecha}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Hora</p>
                      <p className="text-sm font-medium text-gray-700">{selectedCita.hora}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Especialidad</p>
                    <p className="text-sm font-medium text-gray-700">{etiquetaAreaEspecialidad(selectedCita)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Doctor/Especialista</p>
                    <p className="text-sm font-medium text-gray-700">{selectedCita.terapeuta}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Prioridad</p>
                    <PrioridadBadge prioridad={selectedCita.prioridad ?? 'normal'} />
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Notas</p>
                    <p className="text-sm text-gray-600">{selectedCita.notas}</p>
                  </div>
                  {selectedCita.estado === 'Cancelada' && selectedCita.motivoCancelacion && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2">
                      <p className="text-xs font-semibold text-red-800 mb-1">Motivo de cancelación</p>
                      <p className="text-sm text-red-900">{selectedCita.motivoCancelacion}</p>
                    </div>
                  )}
                </div>

                {!editando && (
                  <div className="space-y-2 mt-5">
                    {errorConfirmacionCita && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {errorConfirmacionCita}
                      </div>
                    )}
                    {selectedCita.estado === 'Pendiente' ? (
                      <button
                        type="button"
                        onClick={() => void aceptarCitaYAbrirSeguimiento(selectedCita)}
                        disabled={confirmandoCitaId === selectedCita.id}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        {confirmandoCitaId === selectedCita.id
                          ? 'Aceptando y abriendo seguimiento…'
                          : 'Aceptar cita y abrir seguimiento'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => irASeguimientoClinico(selectedCita)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700 transition-colors"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                        </svg>
                        Iniciar seguimiento clínico
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={abrirEdicion}
                      className="w-full px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors"
                    >
                      Editar fecha y hora
                    </button>
                    {puedeCancelarCita && (
                      <button
                        type="button"
                        onClick={abrirModalCancelar}
                        className="w-full px-4 py-2 bg-white border border-red-200 text-red-700 rounded-xl text-sm font-medium hover:bg-red-50 transition-colors"
                      >
                        Cancelar cita…
                      </button>
                    )}
                  </div>
                )}

                {editando && (
                  <div className="mt-5 rounded-xl border border-green-200 bg-green-50/40 p-4 space-y-3">
                    <p className="text-xs font-semibold text-green-800 uppercase tracking-wider">
                      Reprogramar cita
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-gray-500 mb-1">Nueva fecha</label>
                        <input
                          type="date"
                          value={editando.fechaIso}
                          onChange={(e) => setEditando({ ...editando, fechaIso: e.target.value })}
                          className="w-full text-sm rounded-lg border-gray-200 px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-gray-500 mb-1">Nueva hora</label>
                        <input
                          type="time"
                          value={editando.hora}
                          onChange={(e) => setEditando({ ...editando, hora: e.target.value })}
                          className="w-full text-sm rounded-lg border-gray-200 px-3 py-2"
                        />
                      </div>
                    </div>

                    {editando.fechaIso && (
                      <div className="rounded-lg border border-gray-200 bg-white p-3">
                        <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                          Ocupación del {deIsoDate(editando.fechaIso)}
                        </p>
                        {ocupacionEsteDia.length === 0 ? (
                          <p className="text-xs text-gray-500">Día libre, puedes elegir cualquier hora.</p>
                        ) : (
                          <ul className="text-xs text-gray-600 space-y-1">
                            {ocupacionEsteDia.map((c) => (
                              <li key={c.id} className="flex justify-between gap-2">
                                <span className="font-mono font-semibold">{c.hora}</span>
                                <span className="flex-1 truncate">{c.paciente}</span>
                                <span className="text-gray-400">{c.areaClinica}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={guardarEdicion}
                        disabled={!editando.fechaIso || !editando.hora}
                        className="flex-1 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Guardar cambios
                      </button>
                      <button
                        type="button"
                        onClick={cancelarEdicion}
                        className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-gray-700 text-sm mb-3">
                  Próximas citas de {selectedCita.paciente.split(' ')[0]}
                </h3>
                {proximasDelPaciente.length === 0 ? (
                  <p className="text-xs text-gray-400">Este paciente no tiene otras citas registradas.</p>
                ) : (
                  <div className="space-y-2">
                    {proximasDelPaciente.map((item) => {
                      const lbl = etiquetaCorta(item.fecha);
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            setSelectedId(item.id);
                            setEditando(null);
                          }}
                          className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
                        >
                          <div className="w-10 h-10 bg-green-50 rounded-xl flex flex-col items-center justify-center text-xs shrink-0">
                            <span className="font-bold text-green-700">{lbl.dia}</span>
                            <span className="text-green-500 text-[10px]">{lbl.mes}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-700 truncate">{item.areaClinica}</p>
                            <p className="text-[11px] text-gray-500 font-mono">
                              {item.tipoDocumento || 'DNI'}: {item.dni}
                            </p>
                            <p className="text-xs text-gray-400">
                              {item.hora} · <span className="font-medium">{item.fecha}</span>
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <PrioridadBadge prioridad={item.prioridad ?? 'normal'} />
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${estadoStyles[item.estado]}`}
                            >
                              {item.estado}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-700">
                <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="font-semibold text-gray-700 mb-1">Selecciona una cita</h3>
              <p className="text-sm text-gray-400">
                Haz clic en una cita de la tabla para ver sus detalles aquí.
              </p>
            </div>
          )}
        </div>
      </div>

      {mostrarCancelarCita && selectedCita && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-gray-100">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-red-100 text-red-700">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </span>
              <div>
                <h3 className="text-sm font-semibold text-gray-800">Cancelar cita</h3>
                <p className="text-xs text-gray-500">
                  {selectedCita.paciente} · {selectedCita.fecha} {selectedCita.hora}
                </p>
              </div>
            </div>
            <div className="px-5 py-4 space-y-3">
              <p className="text-sm text-gray-600">
                Indica el motivo de la cancelación. Este dato quedará registrado en la cita.
              </p>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-gray-600">Motivo *</span>
                <textarea
                  value={motivoCancelacion}
                  onChange={(e) => {
                    setMotivoCancelacion(e.target.value);
                    setErrorCancelacion('');
                  }}
                  rows={4}
                  placeholder="Ej. paciente no se presentó, reprogramación solicitada…"
                  className="w-full rounded-xl border-gray-200 px-3 py-2 text-sm resize-none"
                />
              </label>
              {errorCancelacion && (
                <p className="text-sm text-red-700 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
                  {errorCancelacion}
                </p>
              )}
            </div>
            <div className="px-5 py-4 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setMostrarCancelarCita(false);
                  setMotivoCancelacion('');
                  setErrorCancelacion('');
                }}
                disabled={cancelandoCita}
                className="px-4 py-2 rounded-xl text-sm border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Volver
              </button>
              <button
                type="button"
                onClick={() => void ejecutarCancelacionCita()}
                disabled={cancelandoCita}
                className="px-4 py-2 rounded-xl text-sm bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelandoCita ? 'Cancelando…' : 'Confirmar cancelación'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

