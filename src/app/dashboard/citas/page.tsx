// app/dashboard/citas/page.tsx
'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  fechaHoyPeruStr,
  parseFechaDDMMYYYY,
  type Cita,
} from '@/data/citasMock';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useCitasStore } from '@/store/useCitasStore';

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

type CitaApi = Record<string, unknown>;

const estadoToUi = (raw: string): Cita['estado'] => {
  const s = (raw || '').trim().toLowerCase();
  if (s === 'confirmada' || s === 'confirmado') return 'Confirmada';
  if (s === 'completada' || s === 'completado') return 'Completada';
  if (s === 'cancelada' || s === 'cancelado') return 'Cancelada';
  return 'Pendiente';
};

const toNumericId = (raw: unknown, fallback: number): number => {
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) return n;
  const s = String(raw ?? '').trim();
  if (!s) return fallback;
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return hash || fallback;
};

const isoToDdMmYyyy = (isoRaw: string): string => {
  const s = String(isoRaw || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s;
  return `${m[3]}/${m[2]}/${m[1]}`;
};

const hhmmFromBackend = (raw: string): string => {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{2}:\d{2})/);
  return m ? m[1] : s.slice(0, 5);
};

const parseCitasApi = (raw: unknown): Cita[] => {
  const payloadArray =
    Array.isArray(raw)
      ? raw
      : (raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).data))
        ? (raw as Record<string, unknown>).data as unknown[]
        : [];
  const arr: CitaApi[] = payloadArray.filter((x): x is CitaApi => !!x && typeof x === 'object' && !Array.isArray(x));
  return arr.map((item, idx) => ({
    id: toNumericId(item.id, idx + 1),
    paciente: String(item.paciente ?? item.nombre_paciente ?? '').trim(),
    dni: String(item.dni_paciente ?? item.dni ?? item.numero_documento ?? '').trim(),
    areaClinica: String(item.area_clinica ?? item.areaClinica ?? '').trim(),
    fecha: isoToDdMmYyyy(String(item.fecha_cita ?? item.fecha ?? '')),
    hora: hhmmFromBackend(String(item.hora_cita ?? item.hora ?? '')),
    estado: estadoToUi(String(item.estado ?? 'pendiente')),
    terapeuta: String(item.doctor_especialista ?? item.terapeuta ?? '').trim(),
    notas: String(item.notas ?? '').trim(),
  }));
};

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
  paciente: string;
  dni: string;
  areaClinica: string;
  fechaIso: string;
  hora: string;
  terapeuta: string;
  notas: string;
};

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
  const citas = useCitasStore((s) => s.citas);
  const setCitas = useCitasStore((s) => s.setCitas);
  const addCita = useCitasStore((s) => s.addCita);
  const updateCita = useCitasStore((s) => s.updateCita);
  const historias = useHistoriasStore((s) => s.historias);
  const [ordenIngresoById, setOrdenIngresoById] = useState<Record<number, number>>({});

  const [filtroEstado, setFiltroEstado] = useState<string>('Todos');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editando, setEditando] = useState<{ fechaIso: string; hora: string } | null>(null);

  const [mostrarNuevaCita, setMostrarNuevaCita] = useState(false);
  const [errorNuevaCita, setErrorNuevaCita] = useState('');
  const [dniPendienteHistoria, setDniPendienteHistoria] = useState('');
  const [nuevaCita, setNuevaCita] = useState<NuevaCitaForm>({
    paciente: '',
    dni: '',
    areaClinica: '',
    fechaIso: '',
    hora: '',
    terapeuta: '',
    notas: '',
  });

  useEffect(() => {
    let cancelled = false;
    const cargar = async () => {
      try {
        const res = await fetch('/api/cita', { method: 'GET', cache: 'no-store' });
        if (!res.ok) return;
        const body = await res.json().catch(() => []);
        const parsed = parseCitasApi(body);
        if (cancelled) return;
        setCitas(parsed);
        const orden: Record<number, number> = {};
        parsed.forEach((c, idx) => {
          orden[c.id] = idx + 1;
        });
        setOrdenIngresoById(orden);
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

  const colaPendientes = useMemo(() => {
    const pendientes = citas.filter((c) => c.estado === 'Pendiente');
    return [...pendientes].sort((a, b) => {
      const oa = ordenIngresoById[a.id] ?? Number.MAX_SAFE_INTEGER;
      const ob = ordenIngresoById[b.id] ?? Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      return a.id - b.id;
    });
  }, [citas, ordenIngresoById]);

  const numeroColaById = useMemo(() => {
    const map = new Map<number, number>();
    colaPendientes.forEach((c, i) => map.set(c.id, i + 1));
    return map;
  }, [colaPendientes]);

  const top5Proximas = useMemo(() => {
    const hoy = parseFechaDDMMYYYY(fechaHoyPeruStr());
    if (!hoy) return [];
    const futurasOhoy = citas.filter((c) => {
      const f = parseFechaDDMMYYYY(c.fecha);
      if (!f) return false;
      return f.getTime() >= hoy.getTime();
    });
    const base =
      filtroEstado === 'Todos' ? futurasOhoy : futurasOhoy.filter((c) => c.estado === filtroEstado);
    return ordenarPorProximidad(base).slice(0, 5);
  }, [citas, filtroEstado]);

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

  const crearNuevaCita = () => {
    if (
      !nuevaCita.paciente.trim() ||
      !nuevaCita.dni.trim() ||
      !nuevaCita.areaClinica.trim() ||
      !nuevaCita.fechaIso ||
      !nuevaCita.hora ||
      !nuevaCita.terapeuta.trim()
    ) {
      setErrorNuevaCita('Completa todos los campos obligatorios de la cita.');
      setDniPendienteHistoria('');
      return;
    }
    setErrorNuevaCita('');
    setDniPendienteHistoria('');
    const crear = async () => {
      const dni = nuevaCita.dni.trim();
      const existePacienteEnBackend = async (): Promise<boolean> => {
        try {
          const res = await fetch(`/api/admision/dni/${encodeURIComponent(dni)}`, { method: 'GET', cache: 'no-store' });
          if (!res.ok) return false;
          const body = await res.json().catch(() => ({}));
          const o = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
          const hasData = Boolean(
            o.data &&
              typeof o.data === 'object' &&
              !Array.isArray(o.data) &&
              Object.keys(o.data as Record<string, unknown>).length > 0
          );
          return (
            o.exists === true ||
            o.exists === 'true' ||
            o.exists === 1 ||
            hasData ||
            !!String(o.dni ?? o.numero_documento ?? '').trim()
          );
        } catch {
          return false;
        }
      };

      if (!(await existePacienteEnBackend())) {
        setErrorNuevaCita(
          'El paciente no existe en backend. Primero regístralo en Historias Clínicas y luego agenda la cita.'
        );
        setDniPendienteHistoria(dni);
        return;
      }

      const payload = {
        paciente: nuevaCita.paciente.trim(),
        dni_paciente: dni,
        area_clinica: nuevaCita.areaClinica.trim(),
        doctor_especialista: nuevaCita.terapeuta.trim(),
        fecha_cita: nuevaCita.fechaIso,
        hora_cita: `${nuevaCita.hora}:00`,
        estado: 'pendiente',
        notas: nuevaCita.notas.trim() || 'Cita creada manualmente',
      };
      try {
        const res = await fetch('/api/cita', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) return;
        const listRes = await fetch('/api/cita', { method: 'GET', cache: 'no-store' });
        if (listRes.ok) {
          const listBody = await listRes.json().catch(() => []);
          const parsed = parseCitasApi(listBody);
          setCitas(parsed);
          const orden: Record<number, number> = {};
          parsed.forEach((c, idx) => {
            orden[c.id] = idx + 1;
          });
          setOrdenIngresoById(orden);
          const ultima = parsed[parsed.length - 1];
          if (ultima) setSelectedId(ultima.id);
        } else {
          const nextId = (citas.length ? Math.max(...citas.map((c) => c.id)) : 0) + 1;
          addCita({
            id: nextId,
            paciente: payload.paciente,
            dni: payload.dni_paciente,
            areaClinica: payload.area_clinica,
            fecha: deIsoDate(payload.fecha_cita),
            hora: nuevaCita.hora,
            estado: 'Pendiente',
            terapeuta: payload.doctor_especialista,
            notas: payload.notas,
          });
          setSelectedId(nextId);
        }
        setMostrarNuevaCita(false);
        setErrorNuevaCita('');
        setDniPendienteHistoria('');
        setNuevaCita({ paciente: '', dni: '', areaClinica: '', fechaIso: '', hora: '', terapeuta: '', notas: '' });
      } catch {
        setErrorNuevaCita('No se pudo registrar la cita. Intenta nuevamente.');
      }
    };
    void crear();
  };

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
          onClick={() => setMostrarNuevaCita((v) => !v)}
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              placeholder="Paciente"
              value={nuevaCita.paciente}
              onChange={(e) => setNuevaCita({ ...nuevaCita, paciente: e.target.value })}
              onInput={() => {
                setErrorNuevaCita('');
                setDniPendienteHistoria('');
              }}
              className="rounded-xl border-gray-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="DNI del paciente"
              value={nuevaCita.dni}
              onChange={(e) => setNuevaCita({ ...nuevaCita, dni: e.target.value })}
              onInput={() => {
                setErrorNuevaCita('');
                setDniPendienteHistoria('');
              }}
              className="rounded-xl border-gray-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Área clínica / especialidad"
              value={nuevaCita.areaClinica}
              onChange={(e) => setNuevaCita({ ...nuevaCita, areaClinica: e.target.value })}
              onInput={() => {
                setErrorNuevaCita('');
                setDniPendienteHistoria('');
              }}
              className="rounded-xl border-gray-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Doctor / especialista"
              value={nuevaCita.terapeuta}
              onChange={(e) => setNuevaCita({ ...nuevaCita, terapeuta: e.target.value })}
              onInput={() => {
                setErrorNuevaCita('');
                setDniPendienteHistoria('');
              }}
              className="rounded-xl border-gray-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={nuevaCita.fechaIso}
              onChange={(e) => setNuevaCita({ ...nuevaCita, fechaIso: e.target.value })}
              onInput={() => {
                setErrorNuevaCita('');
                setDniPendienteHistoria('');
              }}
              className="rounded-xl border-gray-200 px-3 py-2 text-sm"
            />
            <input
              type="time"
              value={nuevaCita.hora}
              onChange={(e) => setNuevaCita({ ...nuevaCita, hora: e.target.value })}
              onInput={() => {
                setErrorNuevaCita('');
                setDniPendienteHistoria('');
              }}
              className="rounded-xl border-gray-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Notas"
              value={nuevaCita.notas}
              onChange={(e) => setNuevaCita({ ...nuevaCita, notas: e.target.value })}
              onInput={() => {
                setErrorNuevaCita('');
                setDniPendienteHistoria('');
              }}
              className="rounded-xl border-gray-200 px-3 py-2 text-sm"
            />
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
              onClick={crearNuevaCita}
              className="px-4 py-2 rounded-xl text-sm bg-green-600 text-white hover:bg-green-700"
            >
              Guardar cita
            </button>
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
            <p className="text-xs text-gray-400 mt-1">Orden automático por ingreso de registro (GET backend de citas).</p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm font-semibold">
            En cola: {colaPendientes.length}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2">
          {colaPendientes.slice(0, 6).map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className="text-left rounded-xl border border-gray-200 px-3 py-2 hover:border-green-300 hover:bg-green-50/40"
            >
              <p className="text-xs text-gray-400">Turno #{i + 1}</p>
              <p className="text-sm font-medium text-gray-700 truncate">{c.paciente}</p>
              <p className="text-xs text-gray-500 font-mono">DNI: {c.dni}</p>
              <p className="text-xs text-blue-700 font-medium">Especialidad: {c.areaClinica || 'No definida'}</p>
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
      <div className="flex items-center gap-2 flex-wrap">
        {estados.map((e) => (
          <button
            key={e}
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

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left - Table */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80">
                <tr className="text-gray-500 text-xs uppercase tracking-wider">
                  <th className="p-4 text-left font-medium">Paciente</th>
                  <th className="p-4 text-left font-medium">Especialidad</th>
                  <th className="p-4 text-left font-medium">Fecha</th>
                  <th className="p-4 text-left font-medium">Hora</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                  <th className="p-4 text-left font-medium">Acción</th>
                </tr>
              </thead>
              <tbody>
                {top5Proximas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-gray-400 text-sm">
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
                        <td className="p-4 text-gray-600 font-mono text-xs">{cita.dni}</td>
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
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-gray-700">Detalle de cita</h3>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedCita.estado]}`}>
                    {selectedCita.estado}
                  </span>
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
                    <p className="text-xs text-gray-400 mb-1">DNI</p>
                    <p className="text-sm font-mono font-semibold text-gray-700">{selectedCita.dni}</p>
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
                    <p className="text-sm font-medium text-gray-700">{selectedCita.areaClinica}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Doctor/Especialista</p>
                    <p className="text-sm font-medium text-gray-700">{selectedCita.terapeuta}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Notas</p>
                    <p className="text-sm text-gray-600">{selectedCita.notas}</p>
                  </div>
                </div>

                {!editando && (
                  <div className="flex gap-2 mt-5">
                    <button
                      type="button"
                      onClick={abrirEdicion}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors"
                    >
                      Editar fecha y hora
                    </button>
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
                            <p className="text-[11px] text-gray-500 font-mono">DNI: {item.dni}</p>
                            <p className="text-xs text-gray-400">
                              {item.hora} · <span className="font-medium">{item.fecha}</span>
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${estadoStyles[item.estado]}`}
                          >
                            {item.estado}
                          </span>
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
    </div>
  );
}

