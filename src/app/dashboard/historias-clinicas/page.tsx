// app/dashboard/historias-clinicas/page.tsx
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useHistoriasStore, HistoriaClinica } from '@/store/useHistoriasStore';
import {
  parsearListaEvolucionApi,
  filtrarEvolucionesPersistidasEnBd,
  dedupeEvolucionesPorContenidoClinico,
  renumerarEvolucionesCorrelativoUi,
  normalizarCodigoEvolucion,
  type EvolucionApiItem,
} from '@/lib/evolucionBd';
import { exportarPdfHistoriaClinica } from '@/lib/historiaClinicaPdf';
import {
  fetchMapaTipoDocumentoPorNumero,
  sincronizarTiposDocumentoEnHistorias,
} from '@/lib/tipoDocumento';
import { useHistoriasSync } from '@/hooks/useHistoriasSync';
import { extractFilasApi, nombrePacienteDesdeFila } from '@/lib/backendSync';

const estadoStyles: Record<string, string> = {
  Activa: 'bg-green-100 text-green-700',
  Cerrada: 'bg-gray-100 text-gray-600',
  'En revisión': 'bg-yellow-100 text-yellow-700',
};

function parseFechaIngresoMs(dateStr: string): number {
  if (!dateStr || typeof dateStr !== 'string') return 0;
  const parts = dateStr.trim().split('/');
  if (parts.length === 3) {
    const [day, month, year] = parts;
    const t = new Date(`${year}-${month}-${day}`).getTime();
    return Number.isFinite(t) ? t : 0;
  }
  const iso = Date.parse(dateStr);
  return Number.isFinite(iso) ? iso : 0;
}

function inicialesPaciente(nombre: string): string {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0] ?? '?';
  const b = parts[1]?.[0] ?? '';
  return `${a}${b}`.toUpperCase();
}

/** Formato corto de fecha-hora (toleramos ISO o "YYYY-MM-DD HH:mm"). */
function fechaCorta(raw: string | undefined): string {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s) return '';
  const m = s.match(/(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (m) return `${m[1].split('-').reverse().join('/')} ${m[2]}`;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleString('es-PE', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return s;
}

/** Construye un bloque de texto a partir del valor de un campo en cada evolución. */
function construirBloquePorEvolucion(
  evoluciones: EvolucionApiItem[],
  obtenerValor: (ev: EvolucionApiItem) => string
): string {
  if (!evoluciones.length) return '';
  const lineas: string[] = [];
  for (const ev of evoluciones) {
    const valor = (obtenerValor(ev) || '').trim();
    if (!valor) continue;
    const codigo =
      normalizarCodigoEvolucion(ev.id_evolucion) ??
      normalizarCodigoEvolucion(String(ev.id ?? '')) ??
      'EV-—';
    const fecha = fechaCorta(ev.fecha_hora);
    const cabecera = fecha ? `${codigo} · ${fecha}` : codigo;
    lineas.push(`${cabecera}\n${valor}`);
  }
  return lineas.join('\n\n');
}

export default function HistoriasClinicasPage() {
  const historiasDataStore = useHistoriasStore((state) => state.historias);
  const updateHistoria = useHistoriasStore((state) => state.updateHistoria);
  const { cargando: cargandoHistorias, errorSync, refrescar } = useHistoriasSync();

  const historiasData = useMemo(
    () =>
      [...historiasDataStore].sort(
        (a, b) => parseFechaIngresoMs(b.fechaIngreso) - parseFechaIngresoMs(a.fechaIngreso)
      ),
    [historiasDataStore]
  );

  useEffect(() => {
    let cancelled = false;
    void fetchMapaTipoDocumentoPorNumero().then((mapa) => {
      if (!cancelled) sincronizarTiposDocumentoEnHistorias(historiasDataStore, mapa, updateHistoria);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historiasDataStore.length, updateHistoria]);

  const [filtroEstado, setFiltroEstado] = useState<string>('Todas');
  const [selectedHistoria, setSelectedHistoria] = useState<HistoriaClinica | null>(null);
  const [tabActiva, setTabActiva] = useState('resumen');

  // Evoluciones del paciente seleccionado (desde BD vía proxy).
  const [evoluciones, setEvoluciones] = useState<EvolucionApiItem[]>([]);
  const [cargandoEvoluciones, setCargandoEvoluciones] = useState(false);
  const [admisionDetalle, setAdmisionDetalle] = useState<Record<string, unknown> | null>(null);
  const [registroInicialDetalle, setRegistroInicialDetalle] = useState<Record<string, unknown> | null>(null);
  const [cargandoContextoBackend, setCargandoContextoBackend] = useState(false);
  const [evolucionSeleccionIndex, setEvolucionSeleccionIndex] = useState<number | null>(null);
  const [generandoPdf, setGenerandoPdf] = useState<'individual' | 'completo' | null>(null);
  const [pdfStatus, setPdfStatus] = useState<{
    tipo: 'ok' | 'pendiente' | 'error' | 'info';
    mensaje: string;
  } | null>(null);

  const historiasFiltradas =
    filtroEstado === 'Todas'
      ? historiasData
      : historiasData.filter((h) => h.estado === filtroEstado);

  const tabs = [
    { key: 'resumen', label: 'Resumen clínico' },
    { key: 'admision', label: 'Admisión' },
    { key: 'registro', label: 'Consulta' },
    { key: 'diagnostico', label: 'Diagnóstico' },
    { key: 'tratamiento', label: 'Tratamiento' },
    { key: 'observacion', label: 'Observación' },
  ];

  useEffect(() => {
    if (!selectedHistoria?.dni?.trim()) {
      setAdmisionDetalle(null);
      setRegistroInicialDetalle(null);
      return;
    }
    let cancelado = false;
    const dni = selectedHistoria.dni.trim();
    setCargandoContextoBackend(true);

    (async () => {
      try {
        const [admRes, registroRes] = await Promise.all([
          fetch('/api/admision', { method: 'GET', cache: 'no-store' }),
          fetch(`/api/seguimiento/registro-inicial/dni/${encodeURIComponent(dni)}`, {
            method: 'GET',
            cache: 'no-store',
          }),
        ]);

        let filaDetalle: Record<string, unknown> | null = null;
        if (!cancelado && admRes.ok) {
          const body = await admRes.json().catch(() => []);
          const rows = extractFilasApi(body);
          filaDetalle =
            rows.find(
              (row) =>
                String(row.dni ?? row.numero_documento ?? '')
                  .replace(/\D/g, '')
                  .trim() === dni.replace(/\D/g, '').trim()
            ) ?? null;
        }

        if (!cancelado && !filaDetalle) {
          const pacRes = await fetch('/api/paciente', { method: 'GET', cache: 'no-store' });
          if (pacRes.ok) {
            const pacBody = await pacRes.json().catch(() => []);
            const pacRows = extractFilasApi(pacBody);
            filaDetalle =
              pacRows.find(
                (row) =>
                  String(row.numero_documento ?? row.dni ?? '')
                    .replace(/\D/g, '')
                    .trim() === dni.replace(/\D/g, '').trim()
              ) ?? null;
          }
        }
        if (!cancelado) setAdmisionDetalle(filaDetalle);

        if (!cancelado && registroRes.ok) {
          const body = await registroRes.json().catch(() => null);
          if (body && typeof body === 'object' && !Array.isArray(body)) {
            const b = body as Record<string, unknown>;
            if (b.data && typeof b.data === 'object' && !Array.isArray(b.data)) {
              setRegistroInicialDetalle(b.data as Record<string, unknown>);
            } else {
              setRegistroInicialDetalle(b);
            }
          } else if (Array.isArray(body)) {
            const first = body.find((x) => x && typeof x === 'object' && !Array.isArray(x)) as
              | Record<string, unknown>
              | undefined;
            setRegistroInicialDetalle(first ?? null);
          } else {
            setRegistroInicialDetalle(null);
          }
        }
      } finally {
        if (!cancelado) setCargandoContextoBackend(false);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [selectedHistoria?.dni]);

  /** Trae las evoluciones del paciente seleccionado y las normaliza para mostrar. */
  useEffect(() => {
    if (!selectedHistoria?.dni) {
      setEvoluciones([]);
      return;
    }
    const dni = selectedHistoria.dni.trim();
    if (!dni) {
      setEvoluciones([]);
      return;
    }
    let cancelado = false;
    setCargandoEvoluciones(true);

    (async () => {
      try {
        const res = await fetch(`/api/evolucion-clinica/dni/${encodeURIComponent(dni)}`);
        if (!res.ok) {
          if (!cancelado) setEvoluciones([]);
          return;
        }
        const json = await res.json();
        const lista = filtrarEvolucionesPersistidasEnBd(parsearListaEvolucionApi(json));
        const ordenadas = [...lista].sort((a, b) => {
          const ta = a.fecha_hora ? new Date(a.fecha_hora).getTime() : 0;
          const tb = b.fecha_hora ? new Date(b.fecha_hora).getTime() : 0;
          return ta - tb;
        });
        const dedup = dedupeEvolucionesPorContenidoClinico(ordenadas);
        const conCodigo = renumerarEvolucionesCorrelativoUi(dedup);
        if (!cancelado) setEvoluciones(conCodigo);
      } catch {
        if (!cancelado) setEvoluciones([]);
      } finally {
        if (!cancelado) setCargandoEvoluciones(false);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [selectedHistoria?.dni]);

  useEffect(() => {
    setEvolucionSeleccionIndex(null);
    setPdfStatus(null);
    setGenerandoPdf(null);
  }, [selectedHistoria?.id]);

  useEffect(() => {
    if (evoluciones.length === 0) {
      setEvolucionSeleccionIndex(null);
      return;
    }
    setEvolucionSeleccionIndex((prev) =>
      prev !== null && prev >= 0 && prev < evoluciones.length ? prev : 0
    );
  }, [evoluciones]);

  const codigoEvolucionUi = useCallback((raw: string | null | undefined) => {
    return normalizarCodigoEvolucion(raw) ?? '';
  }, []);

  const handleDescargarPdf = useCallback(
    async (modo: 'individual' | 'completo') => {
      if (!selectedHistoria) return;
      if (modo === 'individual') {
        if (evoluciones.length === 0) {
          setPdfStatus({
            tipo: 'error',
            mensaje: 'No hay evoluciones registradas para exportar.',
          });
          return;
        }
        if (evolucionSeleccionIndex === null || !evoluciones[evolucionSeleccionIndex]) {
          setPdfStatus({
            tipo: 'error',
            mensaje: 'Selecciona una observación antes de descargar el PDF individual.',
          });
          return;
        }
      }
      try {
        setGenerandoPdf(modo);
        setPdfStatus({ tipo: 'info', mensaje: 'Generando PDF...' });
        const evActiva =
          modo === 'individual' && evolucionSeleccionIndex !== null
            ? evoluciones[evolucionSeleccionIndex]
            : null;
        const idEv = evActiva
          ? codigoEvolucionUi(evActiva.id_evolucion) || codigoEvolucionUi(String(evActiva.id ?? ''))
          : null;
        const resultado = await exportarPdfHistoriaClinica({
          historia: selectedHistoria,
          evoluciones,
          soloEvolucionId: idEv || null,
        });
        if (resultado.uploadStatus === 'ok') {
          setPdfStatus({
            tipo: 'ok',
            mensaje: `PDF "${resultado.filename}" descargado y guardado en BD.`,
          });
        } else if (resultado.uploadStatus === 'pendiente') {
          setPdfStatus({
            tipo: 'pendiente',
            mensaje:
              resultado.uploadMensaje ??
              `PDF "${resultado.filename}" descargado. (Backend de PDF aún no disponible).`,
          });
        } else {
          setPdfStatus({
            tipo: 'error',
            mensaje:
              resultado.uploadMensaje ??
              `PDF "${resultado.filename}" descargado, pero falló la subida al backend.`,
          });
        }
      } catch (err) {
        setPdfStatus({
          tipo: 'error',
          mensaje:
            err instanceof Error
              ? `Error generando el PDF: ${err.message}`
              : 'Error generando el PDF.',
        });
      } finally {
        setGenerandoPdf(null);
      }
    },
    [selectedHistoria, evoluciones, evolucionSeleccionIndex, codigoEvolucionUi]
  );

  /** Contenido de cada pestaña, construido a partir de evoluciones reales + datos de la HC. */
  const getTabContent = (h: HistoriaClinica) => {
    const f = (...vals: unknown[]) => {
      for (const v of vals) {
        const t = String(v ?? '').trim();
        if (t) return t;
      }
      return '-';
    };
    switch (tabActiva) {
      case 'resumen': {
        const bloque = construirBloquePorEvolucion(
          evoluciones,
          (ev) => ev.sintomas || ev.subjetivo || ''
        );
        if (bloque) return bloque;
        if (h.resumenClinico?.trim()) return h.resumenClinico;
        return `Dx: ${h.diagnostico}. Dr(a): ${h.terapeuta}. Estado: ${h.estado}.`;
      }
      case 'admision':
        return [
          `Paciente: ${f(
            admisionDetalle ? nombrePacienteDesdeFila(admisionDetalle) : '',
            admisionDetalle?.name,
            h.paciente
          )}`,
          `Documento: ${h.tipoDocumento || 'DNI'} ${f(admisionDetalle?.dni, admisionDetalle?.numero_documento, h.dni)}`,
          `Nacimiento: ${f(admisionDetalle?.birthdate)}`,
          `Edad: ${f(admisionDetalle?.age, h.edad)} años`,
          `Género: ${f(admisionDetalle?.genero, h.genero)}`,
          `Teléfono: ${f(admisionDetalle?.phone, h.telefono)}`,
          `Correo: ${f(admisionDetalle?.email, h.email)}`,
          `Dirección: ${f(admisionDetalle?.addres, admisionDetalle?.address, h.distrito)}`,
          `Fecha admisión: ${f(admisionDetalle?.fecha, admisionDetalle?.fecha_admision, h.fechaIngreso)}`,
        ].join('\n');
      case 'registro':
        return [
          '— Signos vitales —',
          `Peso: ${f(registroInicialDetalle?.peso)}`,
          `Talla: ${f(registroInicialDetalle?.talla)}`,
          `Temperatura: ${f(registroInicialDetalle?.temperatura)}`,
          `IMC: ${f(registroInicialDetalle?.imc)}`,
          '',
          '— Antecedentes —',
          `Motivo de consulta: ${f(registroInicialDetalle?.motivo_consulta, registroInicialDetalle?.motivoconsulta, registroInicialDetalle?.condicion_inmunologica, registroInicialDetalle?.condicioninmunologica)}`,
          `Tipo de alergia: ${f(
            registroInicialDetalle?.tipo_alergia,
            Array.isArray(registroInicialDetalle?.medic_adminis_antes)
              ? (registroInicialDetalle!.medic_adminis_antes as string[])
                  .map(String)
                  .find((line) => /^Tipo de alergia:/i.test(line))
                  ?.replace(/^Tipo de alergia:\s*/i, '')
              : ''
          )}`,
          `Medicamentos: ${f(
            registroInicialDetalle?.medicamentos,
            Array.isArray(registroInicialDetalle?.medic_adminis_antes)
              ? (registroInicialDetalle!.medic_adminis_antes as string[]).join(', ')
              : ''
          )}`,
        ].join('\n');
      case 'diagnostico': {
        const bloque = construirBloquePorEvolucion(
          evoluciones,
          (ev) => ev.diagnostico || ev.evaluacion || ''
        );
        return bloque || h.diagnostico || 'Sin diagnóstico registrado.';
      }
      case 'tratamiento': {
        const bloque = construirBloquePorEvolucion(
          evoluciones,
          (ev) => ev.tratamiento || ev.plan || ''
        );
        return bloque || h.planTerapeutico || 'Sin tratamiento clínico registrado.';
      }
      case 'observacion': {
        const bloque = construirBloquePorEvolucion(evoluciones, (ev) => ev.observaciones || '');
        return bloque || h.evolucion || 'Sin observaciones en seguimiento clínico.';
      }
      default:
        return '';
    }
  };

  /** Total de visitas = cantidad de evoluciones clínicas registradas en BD. */
  const visitasCount = evoluciones.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Historias Clínicas</h1>
          <p className="text-sm text-gray-500 mt-1">
            La historia clínica es el documento legal y confidencial que registra toda la información médica del paciente.
            Incluye datos personales, motivo de consulta, antecedentes, evaluaciones, diagnósticos, tratamiento clínico y evolución.
          </p>
        </div>
        <Link
          href="/dashboard/pacientes?nuevo=1"
          className="px-5 py-2.5 bg-white border border-green-600 text-green-700 rounded-xl text-sm font-medium hover:bg-green-50 transition-colors shadow-sm shrink-0"
        >
          + Nuevo paciente
        </Link>
      </div>

      {/* Info Card */}
      <div className="bg-gradient-to-r from-emerald-50 to-green-50 border border-green-200/60 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <span className="text-2xl">📋</span>
          <div>
            <h3 className="font-semibold text-green-800 text-sm">¿Qué es una Historia Clínica?</h3>
            <p className="text-sm text-green-700/80 mt-1">
              Es el registro integral de la atención clínica de cada paciente. Documenta el motivo de consulta,
              antecedentes de salud, evaluaciones realizadas, diagnóstico clínico, plan de intervención y la evolución
              del tratamiento. Es un documento confidencial protegido por la ley de protección de datos del paciente.
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total historias', value: historiasData.length.toString(), icon: '📋', bg: 'from-green-50 to-green-100/50', textColor: 'text-green-700' },
          { label: 'Activas', value: historiasData.filter((h) => h.estado === 'Activa').length.toString(), icon: '✅', bg: 'from-blue-50 to-blue-100/50', textColor: 'text-blue-700' },
          { label: 'En revisión', value: historiasData.filter((h) => h.estado === 'En revisión').length.toString(), icon: '🔍', bg: 'from-yellow-50 to-yellow-100/50', textColor: 'text-yellow-700' },
          { label: 'Cerradas', value: historiasData.filter((h) => h.estado === 'Cerrada').length.toString(), icon: '📁', bg: 'from-gray-50 to-gray-100/50', textColor: 'text-gray-600' },
        ].map((stat, i) => (
          <div key={i} className={`bg-gradient-to-br ${stat.bg} border border-gray-100 rounded-2xl p-4 shadow-sm`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
                <p className={`text-2xl font-bold mt-1 ${stat.textColor}`}>{stat.value}</p>
              </div>
              <span className="text-2xl">{stat.icon}</span>
            </div>
          </div>
        ))}
      </div>

      {(cargandoHistorias || errorSync) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2 ${
            errorSync ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-gray-200 bg-gray-50 text-gray-600'
          }`}
        >
          <span>{cargandoHistorias ? 'Cargando pacientes registrados…' : errorSync}</span>
          <button
            type="button"
            onClick={() => void refrescar()}
            disabled={cargandoHistorias}
            className="text-xs font-semibold text-green-700 hover:underline disabled:opacity-50"
          >
            Actualizar listado
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {['Todas', 'Activa', 'En revisión', 'Cerrada'].map((e) => (
          <button
            key={e}
            onClick={() => setFiltroEstado(e)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
              filtroEstado === e
                ? 'bg-green-600 text-white shadow-md'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-green-300'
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
                  <th className="p-4 text-left font-medium">Código</th>
                  <th className="p-4 text-left font-medium">Paciente</th>
                  <th className="p-4 text-left font-medium">Diagnóstico</th>
                  <th className="p-4 text-left font-medium">Doctor/Especialista</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                  <th className="p-4 text-left font-medium">Actualización</th>
                </tr>
              </thead>
              <tbody>
                {historiasFiltradas.length === 0 && !cargandoHistorias && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-gray-400 text-sm">
                      No hay historias en el listado. Registra un paciente en{' '}
                      <Link href="/dashboard/pacientes?nuevo=1" className="text-green-700 font-medium hover:underline">
                        Pacientes → Agregar nuevo paciente
                      </Link>{' '}
                      y luego continúa con el seguimiento clínico.
                    </td>
                  </tr>
                )}
                {historiasFiltradas.map((h) => (
                  <tr
                    key={h.id}
                    className={`border-t border-gray-50 hover:bg-green-50/30 cursor-pointer transition-colors duration-150 ease-out active:bg-green-50/50 ${
                      selectedHistoria?.id === h.id ? 'bg-green-50/50 ring-1 ring-inset ring-green-200/60' : ''
                    }`}
                    onClick={() => {
                      setSelectedHistoria(h);
                      setTabActiva('resumen');
                    }}
                  >
                    <td className="p-4">
                      <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded-lg text-gray-600">{h.codigo}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                          {inicialesPaciente(h.paciente)}
                        </div>
                        <span className="font-medium text-gray-700">{h.paciente}</span>
                      </div>
                    </td>
                    <td className="p-4 text-gray-600 max-w-[180px] truncate" title={h.diagnostico}>{h.diagnostico}</td>
                    <td className="p-4 text-gray-600">{h.terapeuta}</td>
                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[h.estado] ?? 'bg-gray-100 text-gray-600'}`}>
                        {h.estado}
                      </span>
                    </td>
                    <td className="p-4 text-gray-400 text-xs">{h.ultimaActualizacion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right - Detail Panel: sticky + scroll para navegación fluida entre filas y pestañas */}
        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start lg:max-h-[min(100dvh-5rem,56rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-0.5 [scrollbar-gutter:stable]">
          {selectedHistoria ? (
            <>
              {/* Patient Info */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 transition-shadow duration-200 hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-xs bg-green-100 text-green-700 px-2 py-1 rounded-lg">{selectedHistoria.codigo}</span>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedHistoria.estado] ?? 'bg-gray-100 text-gray-600'}`}>
                    {selectedHistoria.estado}
                  </span>
                </div>

                <h3 className="font-semibold text-gray-800 text-lg">{selectedHistoria.paciente}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  {selectedHistoria.edad} años • {selectedHistoria.tipoDocumento || 'DNI'}: {selectedHistoria.dni}
                </p>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  {[
                    { label: 'Ingreso', value: selectedHistoria.fechaIngreso },
                    { label: 'Doctor/Especialista', value: selectedHistoria.terapeuta },
                    { label: 'Distrito', value: selectedHistoria.distrito },
                    {
                      label: 'Visita',
                      value: cargandoEvoluciones
                        ? '...'
                        : `${visitasCount} ${visitasCount === 1 ? 'visita' : 'visitas'}`,
                    },
                  ].map((item, i) => (
                    <div key={i} className="bg-gray-50 rounded-xl p-2.5">
                      <p className="text-[10px] text-gray-400 uppercase tracking-wider">{item.label}</p>
                      <p className="text-sm font-medium text-gray-700 mt-0.5">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Clinical Tabs */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden transition-shadow duration-200 hover:shadow-md">
                <div
                  className="flex flex-wrap gap-1.5 border-b border-gray-100 bg-gradient-to-b from-gray-50/90 to-white p-2"
                  role="tablist"
                  aria-label="Secciones de la historia clínica"
                >
                  {tabs.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={tabActiva === tab.key}
                      onClick={() => setTabActiva(tab.key)}
                      className={`rounded-lg px-3 py-2 text-left text-xs font-medium leading-snug transition-all duration-200 sm:px-3.5 sm:text-[13px] ${
                        tabActiva === tab.key
                          ? 'bg-white text-green-800 shadow-sm ring-1 ring-green-200/80'
                          : 'text-gray-600 hover:bg-white/80 hover:text-gray-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div
                  key={`${selectedHistoria.id}-${tabActiva}`}
                  className="dashboard-panel-enter p-5"
                >
                  {(cargandoEvoluciones || cargandoContextoBackend) && tabActiva !== 'resumen' ? (
                    <p className="text-sm text-gray-400 italic">Cargando información clínica del backend...</p>
                  ) : (
                    <p className="min-h-[10rem] text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                      {getTabContent(selectedHistoria)}
                    </p>
                  )}
                </div>
              </div>

              {/* Descarga PDF */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
                <div>
                  <h4 className="text-sm font-semibold text-gray-800">Descargar historia clínica</h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    PDF completo con admisión, consulta y seguimientos, o solo la observación seleccionada.
                  </p>
                </div>

                {evoluciones.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="hc-evolucion-pdf" className="text-xs font-semibold text-gray-600">
                      Observación para PDF individual
                    </label>
                    <select
                      id="hc-evolucion-pdf"
                      value={evolucionSeleccionIndex ?? 0}
                      onChange={(e) => setEvolucionSeleccionIndex(Number(e.target.value))}
                      disabled={!!generandoPdf || cargandoEvoluciones}
                      className="w-full rounded-xl border border-gray-200 bg-gray-50/80 py-2 pl-3 pr-8 text-sm font-mono text-green-800 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/25 disabled:opacity-50"
                    >
                      {evoluciones.map((ev, index) => {
                        const codigo =
                          codigoEvolucionUi(ev.id_evolucion) ||
                          codigoEvolucionUi(String(ev.id ?? '')) ||
                          `EV-${String(index + 1).padStart(4, '0')}`;
                        const fecha = fechaCorta(ev.fecha_hora);
                        return (
                          <option key={`${codigo}-${String(ev.id ?? '')}-${index}`} value={index}>
                            {fecha ? `${codigo} · ${fecha}` : codigo}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => handleDescargarPdf('completo')}
                    disabled={!!generandoPdf || cargandoEvoluciones}
                    className="w-full px-4 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {generandoPdf === 'completo' ? 'Generando...' : 'Descargar PDF completo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDescargarPdf('individual')}
                    disabled={
                      !!generandoPdf ||
                      cargandoEvoluciones ||
                      evoluciones.length === 0 ||
                      evolucionSeleccionIndex === null
                    }
                    className="w-full px-4 py-2.5 border-2 border-green-600 bg-white text-green-700 rounded-xl text-sm font-medium hover:bg-green-50 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {generandoPdf === 'individual' ? 'Generando...' : 'Descargar PDF de esta observación'}
                  </button>
                </div>
                
                {pdfStatus && (
                  <div
                    className={`rounded-lg px-3 py-2 text-xs ${
                      pdfStatus.tipo === 'ok'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : pdfStatus.tipo === 'pendiente'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : pdfStatus.tipo === 'error'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    {pdfStatus.mensaje}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/dashboard/historias-clinicas/editar/${selectedHistoria.id}`}
                  className="w-full px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors duration-200 text-center"
                >
                  Editar
                </Link>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="text-4xl mb-3">📋</div>
              <h3 className="font-semibold text-gray-700 mb-1">Selecciona una historia</h3>
              <p className="text-sm text-gray-400">
                Haz clic en una historia clínica de la tabla para ver su contenido completo.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
