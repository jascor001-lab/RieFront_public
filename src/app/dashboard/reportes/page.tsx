// app/dashboard/reportes/page.tsx
'use client';

import { useMemo, useState } from 'react';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useCitasStore } from '@/store/useCitasStore';
import { useDashboardSync } from '@/hooks/useDashboardSync';
import { fechaHoyPeru, type Cita } from '@/data/citasMock';
import {
  claveMes,
  estaEnPeriodo,
  parseFechaActividad,
  parseFechaHoraCita,
  parseFechaHoraSeguimiento,
} from '@/lib/fechasReporte';

/* ------------------------------------------------------------------ */
/* Tipos                                                              */
/* ------------------------------------------------------------------ */

type TipoReporte = 'Mensual' | 'Trimestral' | 'Indicadores';
type EstadoReporte = 'Generado' | 'En proceso';

type Reporte = {
  id: string;
  titulo: string;
  tipo: TipoReporte;
  fechaGeneracion: string;
  generadoPor: string;
  estado: EstadoReporte;
  descripcion: string;
  periodoInicio: Date;
  periodoFin: Date;
  datos: { label: string; value: string }[];
};

/* ------------------------------------------------------------------ */
/* Helpers de fecha                                                   */
/* ------------------------------------------------------------------ */

const MESES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function clave(year: number, month: number): string {
  return claveMes(new Date(year, month, 1));
}

function formatearFechaCorta(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function rangoMes(year: number, month: number): { inicio: Date; fin: Date } {
  const inicio = new Date(year, month, 1);
  const fin = new Date(year, month + 1, 0); // último día del mes
  return { inicio, fin };
}

function rangoTrimestre(year: number, q: number): { inicio: Date; fin: Date } {
  const mesInicio = (q - 1) * 3;
  return {
    inicio: new Date(year, mesInicio, 1),
    fin: new Date(year, mesInicio + 3, 0),
  };
}

function porcentaje(numerador: number, denominador: number): string {
  if (denominador <= 0) return '0%';
  return `${Math.round((numerador / denominador) * 100)}%`;
}

/* ------------------------------------------------------------------ */
/* Estilos                                                            */
/* ------------------------------------------------------------------ */

const estadoStyles: Record<EstadoReporte, string> = {
  Generado: 'bg-green-100 text-green-700',
  'En proceso': 'bg-blue-100 text-blue-700',
};

const tipoIcons: Record<TipoReporte | 'Todos', string> = {
  Todos: '📄',
  Mensual: '📊',
  Trimestral: '📈',
  Indicadores: '🎯',
};

/* ------------------------------------------------------------------ */
/* Página                                                             */
/* ------------------------------------------------------------------ */

export default function ReportesPage() {
  useDashboardSync();

  const historias = useHistoriasStore((s) => s.historias);
  const seguimientos = useHistoriasStore((s) => s.seguimientos);
  const citas = useCitasStore((s) => s.citas);

  const [filtroTipo, setFiltroTipo] = useState<'Todos' | TipoReporte>('Todos');
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);

  const hoy = useMemo(() => fechaHoyPeru(), []);

  /* ---------- Meses con actividad según ingreso y eventos reales ---------- */
  const mesesConActividad = useMemo(() => {
    const set = new Set<string>();
    const registrar = (d: Date | null) => {
      if (!d) return;
      set.add(clave(d.getFullYear(), d.getMonth()));
    };

    for (const h of historias) {
      registrar(parseFechaActividad(h.fechaIngreso));
      const ingreso = parseFechaActividad(h.fechaIngreso);
      const actualizacion = parseFechaActividad(h.ultimaActualizacion);
      if (
        actualizacion &&
        (!ingreso || clave(actualizacion.getFullYear(), actualizacion.getMonth()) !== clave(ingreso.getFullYear(), ingreso.getMonth()))
      ) {
        registrar(actualizacion);
      }
    }
    for (const c of citas) {
      registrar(parseFechaHoraCita(c) ?? parseFechaActividad(c.fecha));
    }
    for (const s of seguimientos) {
      registrar(parseFechaHoraSeguimiento(s.fechaHora));
    }

    return Array.from(set)
      .map((k) => {
        const [yStr, mStr] = k.split('-');
        return { year: Number(yStr), month: Number(mStr) - 1 };
      })
      .sort((a, b) => b.year - a.year || b.month - a.month);
  }, [historias, seguimientos, citas]);

  /* ---------- Cálculos por mes ---------- */
  const metricasPorMes = useMemo(() => {
    const mapa = new Map<
      string,
      {
        citas: Cita[];
        citasCompletadas: number;
        citasPendientes: number;
        citasCanceladas: number;
        pacientesAtendidos: Set<string>;
        pacientesIngresados: Set<string>;
        historiasCreadas: number;
        historiasActualizadas: number;
        historiasCerradas: number;
        seguimientosCount: number;
        doctoresActivos: Set<string>;
      }
    >();

    const bucket = (year: number, month: number) => {
      const k = clave(year, month);
      let entry = mapa.get(k);
      if (!entry) {
        entry = {
          citas: [],
          citasCompletadas: 0,
          citasPendientes: 0,
          citasCanceladas: 0,
          pacientesAtendidos: new Set(),
          pacientesIngresados: new Set(),
          historiasCreadas: 0,
          historiasActualizadas: 0,
          historiasCerradas: 0,
          seguimientosCount: 0,
          doctoresActivos: new Set(),
        };
        mapa.set(k, entry);
      }
      return entry;
    };

    for (const c of citas) {
      const f = parseFechaHoraCita(c) ?? parseFechaActividad(c.fecha);
      if (!f) continue;
      const b = bucket(f.getFullYear(), f.getMonth());
      b.citas.push(c);
      if (c.terapeuta && c.terapeuta !== 'Sin asignar') b.doctoresActivos.add(c.terapeuta);
      if (c.estado === 'Atendida') {
        b.citasCompletadas += 1;
        b.pacientesAtendidos.add(c.dni || c.paciente);
      } else if (c.estado === 'Programada') {
        b.citasPendientes += 1;
      } else if (c.estado === 'Cancelada') {
        b.citasCanceladas += 1;
      }
    }

    for (const h of historias) {
      const ingreso = parseFechaActividad(h.fechaIngreso);
      if (ingreso) {
        const b = bucket(ingreso.getFullYear(), ingreso.getMonth());
        b.historiasCreadas += 1;
        b.pacientesIngresados.add(h.dni || h.paciente);
        if (h.terapeuta && h.terapeuta !== 'Sin asignar') b.doctoresActivos.add(h.terapeuta);
      }

      const update = parseFechaActividad(h.ultimaActualizacion);
      if (update) {
        const b = bucket(update.getFullYear(), update.getMonth());
        if (
          !ingreso ||
          clave(update.getFullYear(), update.getMonth()) !== clave(ingreso.getFullYear(), ingreso.getMonth())
        ) {
          b.historiasActualizadas += 1;
        }
        if (h.estado === 'Cerrada') b.historiasCerradas += 1;
        if (h.terapeuta && h.terapeuta !== 'Sin asignar') b.doctoresActivos.add(h.terapeuta);
      }
    }

    for (const s of seguimientos) {
      const d = parseFechaHoraSeguimiento(s.fechaHora);
      if (!d) continue;
      const b = bucket(d.getFullYear(), d.getMonth());
      b.seguimientosCount += 1;
      if (s.medico) b.doctoresActivos.add(s.medico);
    }

    return mapa;
  }, [historias, seguimientos, citas]);

  /* ---------- Helper: agregado en un rango (para trimestrales) ---------- */
  const metricasEnRango = (inicio: Date, fin: Date) => {
    let citasTotales = 0;
    let citasCompletadas = 0;
    let citasCanceladas = 0;
    const pacientesAtendidos = new Set<string>();
    const pacientesIngresados = new Set<string>();
    let historiasCreadas = 0;
    let historiasCerradas = 0;
    let seguimientosCount = 0;

    for (const c of citas) {
      const f = parseFechaHoraCita(c) ?? parseFechaActividad(c.fecha);
      if (!f || !estaEnPeriodo(f, inicio, fin)) continue;
      citasTotales += 1;
      if (c.estado === 'Atendida') {
        citasCompletadas += 1;
        pacientesAtendidos.add(c.dni || c.paciente);
      }
      if (c.estado === 'Cancelada') citasCanceladas += 1;
    }
    for (const h of historias) {
      const ingreso = parseFechaActividad(h.fechaIngreso);
      if (ingreso && estaEnPeriodo(ingreso, inicio, fin)) {
        historiasCreadas += 1;
        pacientesIngresados.add(h.dni || h.paciente);
      }
      const update = parseFechaActividad(h.ultimaActualizacion);
      if (update && estaEnPeriodo(update, inicio, fin) && h.estado === 'Cerrada') {
        historiasCerradas += 1;
      }
    }
    for (const s of seguimientos) {
      const d = parseFechaHoraSeguimiento(s.fechaHora);
      if (!d || !estaEnPeriodo(d, inicio, fin)) continue;
      seguimientosCount += 1;
    }

    return {
      citasTotales,
      citasCompletadas,
      citasCanceladas,
      pacientesAtendidos,
      pacientesIngresados,
      historiasCreadas,
      historiasCerradas,
      seguimientosCount,
    };
  };

  /* ---------- Construcción de reportes ---------- */
  const reportes = useMemo<Reporte[]>(() => {
    const lista: Reporte[] = [];

    /* Mensuales (uno por mes con actividad) */
    for (const { year, month } of mesesConActividad) {
      const { inicio, fin } = rangoMes(year, month);
      const m = metricasPorMes.get(clave(year, month));
      const esMesActual = year === hoy.getFullYear() && month === hoy.getMonth();
      const mesEnCurso = esMesActual && fin >= hoy;

      lista.push({
        id: `mensual-${year}-${month}`,
        titulo: `Reporte mensual · ${MESES_ES[month]} ${year}`,
        tipo: 'Mensual',
        fechaGeneracion: mesEnCurso ? formatearFechaCorta(hoy) : formatearFechaCorta(fin),
        generadoPor: 'Sistema',
        estado: mesEnCurso ? 'En proceso' : 'Generado',
        descripcion: `Resumen de ${MESES_ES[month]} ${year} según ingreso de pacientes, citas agendadas/atendidas y seguimientos registrados en ese período.`,
        periodoInicio: inicio,
        periodoFin: fin,
        datos: [
          { label: 'Pacientes ingresados', value: String(m?.pacientesIngresados.size ?? 0) },
          { label: 'Citas en el período', value: String(m?.citas.length ?? 0) },
          { label: 'Citas atendidas', value: String(m?.citasCompletadas ?? 0) },
          { label: 'Citas programadas', value: String(m?.citasPendientes ?? 0) },
          { label: 'Citas canceladas', value: String(m?.citasCanceladas ?? 0) },
          { label: 'Pacientes atendidos (citas)', value: String(m?.pacientesAtendidos.size ?? 0) },
          { label: 'Historias abiertas en el mes', value: String(m?.historiasCreadas ?? 0) },
          { label: 'Historias actualizadas', value: String(m?.historiasActualizadas ?? 0) },
          { label: 'Altas otorgadas', value: String(m?.historiasCerradas ?? 0) },
          { label: 'Seguimientos registrados', value: String(m?.seguimientosCount ?? 0) },
        ],
      });
    }

    /* Trimestrales (Q1..Q4 por cada año con datos) */
    const añosConDatos = Array.from(
      new Set(mesesConActividad.map((m) => m.year))
    ).sort((a, b) => b - a);

    for (const year of añosConDatos) {
      for (let q = 4; q >= 1; q--) {
        const { inicio, fin } = rangoTrimestre(year, q);
        // Solo incluir trimestres donde haya al menos un mes con actividad.
        const tieneActividad = mesesConActividad.some(
          (mm) => mm.year === year && mm.month >= (q - 1) * 3 && mm.month <= (q - 1) * 3 + 2
        );
        if (!tieneActividad) continue;
        const m = metricasEnRango(inicio, fin);
        const trimestreEnCurso = fin >= hoy && inicio <= hoy;

        lista.push({
          id: `trimestral-${year}-Q${q}`,
          titulo: `Reporte trimestral · Q${q} ${year}`,
          tipo: 'Trimestral',
          fechaGeneracion: formatearFechaCorta(fin > hoy ? hoy : fin),
          generadoPor: 'Sistema',
          estado: trimestreEnCurso ? 'En proceso' : 'Generado',
          descripcion: `Consolidado Q${q} ${year} (${MESES_ES[(q - 1) * 3]} – ${MESES_ES[(q - 1) * 3 + 2]}) según fechas reales de ingreso, citas y seguimientos.`,
          periodoInicio: inicio,
          periodoFin: fin,
          datos: [
            { label: 'Pacientes ingresados', value: String(m.pacientesIngresados.size) },
            { label: 'Citas en el trimestre', value: String(m.citasTotales) },
            { label: 'Citas atendidas', value: String(m.citasCompletadas) },
            { label: 'Tasa de asistencia', value: porcentaje(m.citasCompletadas, m.citasTotales) },
            { label: 'Cancelaciones', value: String(m.citasCanceladas) },
            { label: 'Pacientes atendidos (citas)', value: String(m.pacientesAtendidos.size) },
            { label: 'Nuevos ingresos (historias)', value: String(m.historiasCreadas) },
            { label: 'Altas clínicas', value: String(m.historiasCerradas) },
            { label: 'Seguimientos registrados', value: String(m.seguimientosCount) },
          ],
        });
      }
    }

    /* Indicadores de rendimiento por mes */
    for (const { year, month } of mesesConActividad) {
      const { inicio, fin } = rangoMes(year, month);
      const m = metricasPorMes.get(clave(year, month));
      const mesEnCurso = fin >= hoy && inicio <= hoy;
      const diasEnMes = fin.getDate();
      const citasTotales = m?.citas.length ?? 0;
      const completadas = m?.citasCompletadas ?? 0;
      const canceladas = m?.citasCanceladas ?? 0;
      const ocupacion = porcentaje(citasTotales, diasEnMes * 8); // referencia: 8 cupos/día

      lista.push({
        id: `indicadores-${year}-${month}`,
        titulo: `Indicadores de rendimiento · ${MESES_ES[month]} ${year}`,
        tipo: 'Indicadores',
        fechaGeneracion: formatearFechaCorta(fin > hoy ? hoy : fin),
        generadoPor: 'Sistema',
        estado: mesEnCurso ? 'En proceso' : 'Generado',
        descripcion: `KPIs de ${MESES_ES[month]} ${year} calculados con las fechas de ingreso y atención registradas en el sistema.`,
        periodoInicio: inicio,
        periodoFin: fin,
        datos: [
          { label: 'Pacientes ingresados', value: String(m?.pacientesIngresados.size ?? 0) },
          { label: 'Ocupación estimada', value: ocupacion },
          { label: 'Tasa de asistencia', value: porcentaje(completadas, citasTotales) },
          { label: 'Citas canceladas', value: porcentaje(canceladas, citasTotales) },
          { label: 'Citas atendidas', value: String(completadas) },
          { label: 'Seguimientos generados', value: String(m?.seguimientosCount ?? 0) },
          { label: 'Doctores/Especialistas activos', value: String(m?.doctoresActivos.size ?? 0) },
          { label: 'Pacientes atendidos (citas)', value: String(m?.pacientesAtendidos.size ?? 0) },
        ],
      });
    }

    // Orden: más recientes primero, tipo Mensual > Indicadores > Trimestral dentro del mismo período.
    lista.sort((a, b) => {
      const t = b.periodoInicio.getTime() - a.periodoInicio.getTime();
      if (t !== 0) return t;
      const orden: Record<TipoReporte, number> = { Mensual: 0, Indicadores: 1, Trimestral: 2 };
      return orden[a.tipo] - orden[b.tipo];
    });

    return lista;
  }, [mesesConActividad, metricasPorMes, hoy, historias, seguimientos]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Selección y filtrado ---------- */
  const reportesFiltrados =
    filtroTipo === 'Todos' ? reportes : reportes.filter((r) => r.tipo === filtroTipo);

  const seleccionado =
    reportes.find((r) => r.id === seleccionadoId) ?? reportesFiltrados[0] ?? null;

  /* ---------- Stats ---------- */
  const stats = useMemo(() => {
    return [
      {
        label: 'Total reportes',
        value: reportes.length.toString(),
        icon: '📄',
        bg: 'from-green-50 to-green-100/50',
        textColor: 'text-green-700',
      },
      {
        label: 'Mensuales',
        value: reportes.filter((r) => r.tipo === 'Mensual').length.toString(),
        icon: '📊',
        bg: 'from-blue-50 to-blue-100/50',
        textColor: 'text-blue-700',
      },
      {
        label: 'Trimestrales',
        value: reportes.filter((r) => r.tipo === 'Trimestral').length.toString(),
        icon: '📈',
        bg: 'from-purple-50 to-purple-100/50',
        textColor: 'text-purple-700',
      },
      {
        label: 'Indicadores',
        value: reportes.filter((r) => r.tipo === 'Indicadores').length.toString(),
        icon: '🎯',
        bg: 'from-yellow-50 to-yellow-100/50',
        textColor: 'text-yellow-700',
      },
    ];
  }, [reportes]);

  /* ---------- Render ---------- */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Reportes</h1>
          <p className="text-sm text-gray-500 mt-1">
            Los reportes se agrupan por el mes y trimestre en que los pacientes ingresan y reciben atención
            (fecha de admisión, citas y seguimientos). Solo aparecen períodos con actividad registrada.
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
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

      {/* Filtros */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['Todos', 'Mensual', 'Trimestral', 'Indicadores'] as const).map((e) => (
          <button
            key={e}
            onClick={() => setFiltroTipo(e)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
              filtroTipo === e
                ? 'bg-green-600 text-white shadow-md'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-green-300'
            }`}
          >
            {e !== 'Todos' && <span className="mr-1">{tipoIcons[e]}</span>}
            {e}
          </button>
        ))}
      </div>

      {/* Grid principal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Izquierda - Cards de reporte */}
        <div className="lg:col-span-2 space-y-3">
          {reportesFiltrados.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="text-4xl mb-3">📭</div>
              <h3 className="font-semibold text-gray-700 mb-1">No hay reportes disponibles</h3>
              <p className="text-sm text-gray-400">
                Registra historias clínicas, citas o seguimientos para generar reportes automáticamente.
              </p>
            </div>
          ) : (
            reportesFiltrados.map((r) => (
              <div
                key={r.id}
                onClick={() => setSeleccionadoId(r.id)}
                className={`bg-white rounded-2xl border shadow-sm p-5 cursor-pointer transition-all duration-200 hover:shadow-md hover:border-green-200 ${
                  seleccionado?.id === r.id ? 'border-green-400 ring-1 ring-green-200' : 'border-gray-100'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-xl shrink-0">
                      {tipoIcons[r.tipo]}
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-800 text-sm">{r.titulo}</h3>
                      <p className="text-xs text-gray-400 mt-1">
                        {r.tipo} • Generado por {r.generadoPor} • {r.fechaGeneracion}
                      </p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 ${estadoStyles[r.estado]}`}>
                    {r.estado}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-3 line-clamp-2">{r.descripcion}</p>
              </div>
            ))
          )}
        </div>

        {/* Derecha - Detalle */}
        <div className="space-y-4">
          {seleccionado ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">{tipoIcons[seleccionado.tipo]}</span>
                <div>
                  <h3 className="font-semibold text-gray-800">{seleccionado.titulo}</h3>
                  <span
                    className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[seleccionado.estado]}`}
                  >
                    {seleccionado.estado}
                  </span>
                </div>
              </div>

              <p className="text-sm text-gray-600 mb-5">{seleccionado.descripcion}</p>

              <div className="bg-gray-50 rounded-xl p-3 mb-4 text-xs text-gray-500">
                <strong className="text-gray-700">Período:</strong>{' '}
                {formatearFechaCorta(seleccionado.periodoInicio)} – {formatearFechaCorta(seleccionado.periodoFin)}
              </div>

              <div className="space-y-2">
                {seleccionado.datos.map((d, i) => (
                  <div
                    key={i}
                    className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0"
                  >
                    <span className="text-sm text-gray-500">{d.label}</span>
                    <span className="text-sm font-bold text-gray-800">{d.value}</span>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 mt-5">
                <button className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors">
                  Descargar PDF
                </button>
                <button className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors">
                  Imprimir
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="text-4xl mb-3">📈</div>
              <h3 className="font-semibold text-gray-700 mb-1">Selecciona un reporte</h3>
              <p className="text-sm text-gray-400">
                Haz clic en un reporte de la lista para ver sus datos detallados.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
