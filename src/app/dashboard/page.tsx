// app/dashboard/page.tsx
'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useDashboardSync } from '@/hooks/useDashboardSync';
import { useAuthStore } from '@/store/useAuthStore';
import { useHistoriasStore, type HistoriaClinica, type SeguimientoClinico } from '@/store/useHistoriasStore';
import { useCitasStore } from '@/store/useCitasStore';
import {
  fechaHoyPeru,
  fechaHoyPeruStr,
  parseFechaDDMMYYYY,
  diasHasta,
  type Cita,
} from '@/data/citasMock';

const estadoStyles: Record<string, string> = {
  Programada: 'bg-yellow-100 text-yellow-700',
  Atendida: 'bg-blue-100 text-blue-700',
  Cancelada: 'bg-red-100 text-red-700',
};

const ESTILO_ACTIVIDAD: Record<string, string> = {
  hc: 'bg-blue-50 text-blue-600',
  cita: 'bg-green-50 text-green-600',
  reporte: 'bg-purple-50 text-purple-600',
  nuevo: 'bg-orange-50 text-orange-600',
};

/** Inicio (lunes 00:00) de la semana de `d` en hora local. */
function inicioSemana(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dia = (x.getDay() + 6) % 7; // 0=lunes
  x.setDate(x.getDate() - dia);
  return x;
}

/** Inicio del mes de `d`. */
function inicioMes(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/** Saludo según la hora local. */
function saludoSegunHora(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/** Diferencia relativa amable en español ("hace 30 min", "ayer", "hace 3 días"). */
function tiempoRelativo(fecha: Date): string {
  const ahora = new Date();
  const ms = ahora.getTime() - fecha.getTime();
  const min = Math.round(ms / 60000);
  if (min < 1) return 'hace instantes';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d === 1) return 'ayer';
  if (d < 30) return `hace ${d} días`;
  const m = Math.round(d / 30);
  if (m === 1) return 'hace 1 mes';
  return `hace ${m} meses`;
}

export default function DashboardPage() {
  const { errorSync, refrescar, cargando } = useDashboardSync();
  const user = useAuthStore((state) => state.user);
  const citas = useCitasStore((state) => state.citas);
  const historias = useHistoriasStore((state) => state.historias);
  const seguimientos = useHistoriasStore((state) => state.seguimientos);

  const firstName = user ? user.name : 'Usuario';
  const fullName = user ? `${user.name} ${user.lastname}`.trim() : '';

  /** Personal de planta vs médico tratante: el primero ve todo, el segundo solo lo suyo. */
  const esStaff = useMemo(() => {
    const area = (user?.area || '').toLowerCase();
    return area === 'administracion' || area === 'admisión' || area === 'admision';
  }, [user?.area]);

  /** Match flexible entre el terapeuta/medico de un registro y el usuario logueado. */
  const pertenece = useMemo(() => {
    if (!user) return () => false;
    const full = fullName.toLowerCase();
    const last = (user.lastname || '').toLowerCase();
    const first = (user.name || '').toLowerCase();
    return (referencia: string) => {
      if (esStaff) return true;
      const ref = (referencia || '').toLowerCase();
      if (!ref) return false;
      if (ref === full) return true;
      if (last && ref.includes(last)) return true;
      if (first && ref.includes(first)) return true;
      return false;
    };
  }, [esStaff, fullName, user]);

  /** Cohortes derivados. */
  const hoy = useMemo(() => fechaHoyPeru(), []);
  const hoyStr = useMemo(() => fechaHoyPeruStr(), []);
  const inicioDeSemana = useMemo(() => inicioSemana(hoy), [hoy]);
  const inicioDeMes = useMemo(() => inicioMes(hoy), [hoy]);

  const historiasDelDoctor: HistoriaClinica[] = useMemo(
    () => historias.filter((h) => pertenece(h.terapeuta)),
    [historias, pertenece]
  );
  const citasDelDoctor: Cita[] = useMemo(
    () => citas.filter((c) => pertenece(c.terapeuta)),
    [citas, pertenece]
  );
  const seguimientosDelDoctor: SeguimientoClinico[] = useMemo(
    () => seguimientos.filter((s) => pertenece(s.medico)),
    [seguimientos, pertenece]
  );

  /**
   * Si el backend trae historias/citas sin profesional asignado todavía,
   * no dejar el dashboard vacío: mostrar el total del sistema.
   */
  const historiasVisibles: HistoriaClinica[] = useMemo(
    () => (historiasDelDoctor.length > 0 ? historiasDelDoctor : historias),
    [historiasDelDoctor, historias]
  );
  const citasVisibles: Cita[] = useMemo(
    () => (citasDelDoctor.length > 0 ? citasDelDoctor : citas),
    [citasDelDoctor, citas]
  );
  const seguimientosVisibles: SeguimientoClinico[] = useMemo(
    () => (seguimientosDelDoctor.length > 0 ? seguimientosDelDoctor : seguimientos),
    [seguimientosDelDoctor, seguimientos]
  );
  const usaFallbackSistema = !esStaff && historiasDelDoctor.length === 0 && historias.length > 0;

  /** KPIs. */
  const pacientesActivos = useMemo(() => {
    const dnis = new Set(
      historiasVisibles
        .filter((h) => h.estado === 'Activa')
        .map((h) => String(h.dni || '').trim())
        .filter(Boolean)
    );
    return dnis.size;
  }, [historiasVisibles]);
  const citasHoy = citasVisibles.filter((c) => c.fecha === hoyStr).length;
  const historiasCreadas = historias.length;
  const reportesDelMes = seguimientosVisibles.filter((s) => {
    const f = new Date(s.fechaHora);
    return Number.isFinite(f.getTime()) && f >= inicioDeMes;
  }).length;

  /** Tabla "Citas de hoy" enriquecida con diagnóstico desde la HC del paciente. */
  const citasDeHoy = useMemo(() => {
    return citasVisibles
      .filter((c) => c.fecha === hoyStr)
      .map((c) => {
        const hc =
          historias.find((h) => h.dni?.trim() === c.dni?.trim()) ??
          historias.find((h) => h.paciente.toLowerCase() === c.paciente.toLowerCase());
        return { ...c, diagnostico: hc?.diagnostico ?? c.areaClinica };
      })
      .sort((a, b) => a.hora.localeCompare(b.hora));
  }, [citasVisibles, historias, hoyStr]);

  /** Alertas: citas dentro de los próximos 5 días (sin contar las de hoy). */
  const alertasProximas = useMemo(() => {
    return citasVisibles
      .map((c) => {
        const f = parseFechaDDMMYYYY(c.fecha);
        if (!f) return null;
        const dias = diasHasta(f, hoy);
        return { cita: c, dias };
      })
      .filter((x): x is { cita: Cita; dias: number } => !!x && x.dias >= 0 && x.dias <= 5 && x.cita.estado !== 'Cancelada')
      .sort((a, b) => a.dias - b.dias);
  }, [citasVisibles, hoy]);

  /** Resumen semanal: completadas, historias actualizadas, reportes generados. */
  const resumenSemanal = useMemo(() => {
    const citasEstaSemana = citasVisibles.filter((c) => {
      const f = parseFechaDDMMYYYY(c.fecha);
      return f && f >= inicioDeSemana;
    });
    const completadas = citasEstaSemana.filter((c) => c.estado === 'Atendida').length;
    const totalSemana = citasEstaSemana.length || 1;

    const historiasActualizadas = historiasVisibles.filter((h) => {
      const f = parseFechaDDMMYYYY(h.ultimaActualizacion);
      return f && f >= inicioDeSemana;
    }).length;

    const reportesGenerados = seguimientosVisibles.filter((s) => {
      const f = new Date(s.fechaHora);
      return Number.isFinite(f.getTime()) && f >= inicioDeSemana;
    }).length;

    return {
      citasCompletadas: { hechas: completadas, total: citasEstaSemana.length, pct: Math.round((completadas / totalSemana) * 100) },
      historiasActualizadas: {
        hechas: historiasActualizadas,
        total: Math.max(historiasVisibles.length, 1),
        pct: Math.min(100, Math.round((historiasActualizadas / Math.max(historiasVisibles.length, 1)) * 100)),
      },
      reportesGenerados: {
        hechas: reportesGenerados,
        total: Math.max(reportesGenerados, citasEstaSemana.length || 5),
        pct: Math.min(100, Math.round((reportesGenerados / Math.max(citasEstaSemana.length || 5, 1)) * 100)),
      },
    };
  }, [citasVisibles, historiasVisibles, seguimientosVisibles, inicioDeSemana]);

  /** Actividad reciente derivada de historias y seguimientos. */
  const actividadReciente = useMemo(() => {
    const items: Array<{ tipo: 'hc' | 'reporte' | 'nuevo'; texto: string; fecha: Date; icono: string }> = [];
    historiasVisibles.forEach((h) => {
      const f = parseFechaDDMMYYYY(h.ultimaActualizacion);
      if (f) {
        items.push({
          tipo: 'hc',
          texto: `Se actualizó la historia clínica de ${h.paciente}`,
          fecha: f,
          icono: '📋',
        });
      }
      const fIngreso = parseFechaDDMMYYYY(h.fechaIngreso);
      if (fIngreso) {
        items.push({
          tipo: 'nuevo',
          texto: `Paciente registrado: ${h.paciente}`,
          fecha: fIngreso,
          icono: '👤',
        });
      }
    });
    seguimientosVisibles.forEach((s) => {
      const f = new Date(s.fechaHora);
      if (Number.isFinite(f.getTime())) {
        const hc = historias.find((h) => h.id === s.historiaId);
        items.push({
          tipo: 'reporte',
          texto: `Nuevo reporte clínico${hc ? ` de ${hc.paciente}` : ''} (${s.id})`,
          fecha: f,
          icono: '📈',
        });
      }
    });
    return items
      .sort((a, b) => b.fecha.getTime() - a.fecha.getTime())
      .slice(0, 6);
  }, [historiasVisibles, seguimientosVisibles, historias]);

  return (
    <div className="space-y-6">
      {errorSync ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex flex-wrap items-center justify-between gap-3">
          <p>{errorSync}</p>
          <button
            type="button"
            onClick={() => void refrescar()}
            disabled={cargando}
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-red-50 disabled:opacity-60"
          >
            {cargando ? 'Actualizando…' : 'Reintentar'}
          </button>
        </div>
      ) : null}

      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-green-700 to-green-600 rounded-2xl p-6 text-white shadow-lg">
        <h1 className="text-2xl font-bold">{saludoSegunHora()}, {firstName} 👋</h1>
        <p className="text-green-100 mt-1 text-sm">
          {citasHoy > 0
            ? `Tienes ${citasHoy} cita${citasHoy === 1 ? '' : 's'} programada${citasHoy === 1 ? '' : 's'} para hoy`
            : 'No tienes citas programadas para hoy'}
          {alertasProximas.length > 0 ? ` y ${alertasProximas.length} pendiente${alertasProximas.length === 1 ? '' : 's'} en los próximos 5 días.` : '.'}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Pacientes activos</p>
          <h3 className="text-3xl font-bold text-green-700 mt-1">{pacientesActivos}</h3>
          <p className="text-[11px] text-gray-400 mt-1">
            {esStaff
              ? 'Total del sistema (Activas)'
              : usaFallbackSistema
                ? 'Mostrando total del sistema'
                : `Asignados a ${fullName || 'ti'}`}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Citas hoy</p>
          <h3 className="text-3xl font-bold text-blue-700 mt-1">{citasHoy}</h3>
          <p className="text-[11px] text-gray-400 mt-1">
            {citasHoy > 0 ? `${citasHoy} paciente${citasHoy === 1 ? '' : 's'} agendado${citasHoy === 1 ? '' : 's'}` : 'Sin citas hoy'}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Historias creadas</p>
          <h3 className="text-3xl font-bold text-emerald-700 mt-1">{historiasCreadas}</h3>
          <p className="text-[11px] text-gray-400 mt-1">Total acumulado en el sistema</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Reportes del mes</p>
          <h3 className="text-3xl font-bold text-purple-700 mt-1">{reportesDelMes}</h3>
          <p className="text-[11px] text-gray-400 mt-1">Seguimientos registrados este mes</p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left - Citas de hoy + Actividad reciente */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-semibold text-gray-700">Citas de hoy</h3>
              <Link href="/dashboard/citas" className="text-xs font-medium text-green-600 hover:text-green-800">
                Ver todas →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50/80">
                  <tr className="text-gray-500 text-xs uppercase tracking-wider">
                    <th className="p-3 text-left font-medium">Hora</th>
                    <th className="p-3 text-left font-medium">Paciente</th>
                    <th className="p-3 text-left font-medium">Diagnóstico</th>
                    <th className="p-3 text-left font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {citasDeHoy.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-gray-400 text-sm">
                        No hay citas programadas para hoy.
                      </td>
                    </tr>
                  ) : (
                    citasDeHoy.map((c) => (
                      <tr key={c.id} className="border-t border-gray-50 hover:bg-green-50/30 transition-colors">
                        <td className="p-3 font-mono font-semibold text-gray-700">{c.hora}</td>
                        <td className="p-3 text-gray-700">{c.paciente}</td>
                        <td className="p-3 text-gray-500 max-w-[200px] truncate" title={c.diagnostico}>{c.diagnostico}</td>
                        <td className="p-3">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${estadoStyles[c.estado]}`}>
                            {c.estado}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Actividad reciente */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h3 className="font-semibold text-gray-700 mb-4">Actividad reciente</h3>
            {actividadReciente.length === 0 ? (
              <p className="text-sm text-gray-400">
                Aún no hay movimientos. Cuando registres pacientes o reportes aparecerán aquí.
              </p>
            ) : (
              <div className="space-y-4">
                {actividadReciente.map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm shrink-0 ${ESTILO_ACTIVIDAD[item.tipo]}`}>
                      {item.icono}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-700">{item.texto}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{tiempoRelativo(item.fecha)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right - Alertas + Resumen semanal */}
        <div className="space-y-6">
          {/* Alertas pendientes */}
          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">Alertas y pendientes</h3>
              <span className="text-xs text-gray-400">Próximos 5 días</span>
            </div>
            {alertasProximas.length === 0 ? (
              <p className="text-sm text-gray-400">Sin citas en los próximos 5 días.</p>
            ) : (
              <div className="space-y-2">
                {alertasProximas.map(({ cita, dias }) => {
                  const tono =
                    dias === 0
                      ? 'bg-red-50 border-red-100 text-red-700'
                      : dias <= 2
                        ? 'bg-amber-50 border-amber-100 text-amber-700'
                        : 'bg-blue-50 border-blue-100 text-blue-700';
                  const cuando =
                    dias === 0
                      ? 'hoy'
                      : dias === 1
                        ? 'mañana'
                        : `en ${dias} días`;
                  return (
                    <div key={cita.id} className={`rounded-xl border p-3 text-sm ${tono}`}>
                      <p className="font-semibold leading-tight">{cita.paciente}</p>
                      <p className="text-xs mt-0.5 opacity-80">
                        {cita.areaClinica} · {cita.fecha} {cita.hora}
                      </p>
                      <p className="text-[11px] mt-1 font-medium uppercase tracking-wider opacity-80">
                        Cita {cuando}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Resumen semanal */}
          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Resumen semanal</h3>
            <div className="space-y-3">
              {[
                {
                  label: 'Citas atendidas',
                  value: `${resumenSemanal.citasCompletadas.hechas}/${resumenSemanal.citasCompletadas.total}`,
                  pct: resumenSemanal.citasCompletadas.pct,
                  color: 'bg-green-500',
                },
                {
                  label: 'Historias actualizadas',
                  value: `${resumenSemanal.historiasActualizadas.hechas}/${resumenSemanal.historiasActualizadas.total}`,
                  pct: resumenSemanal.historiasActualizadas.pct,
                  color: 'bg-blue-500',
                },
                {
                  label: 'Reportes generados',
                  value: `${resumenSemanal.reportesGenerados.hechas}/${resumenSemanal.reportesGenerados.total}`,
                  pct: resumenSemanal.reportesGenerados.pct,
                  color: 'bg-purple-500',
                },
              ].map((item, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">{item.label}</span>
                    <span className="text-gray-400 font-medium">{item.value}</span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.color} transition-all duration-500`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-gray-400">
              Calculado en base a la información ingresada esta semana (lunes a hoy).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
