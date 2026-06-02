// app/dashboard/pacientes/page.tsx
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PacienteValidacionAdmisionWizard } from '@/components/pacientes/PacienteValidacionAdmisionWizard';
import type { PacienteAdmisionCompletado } from '@/hooks/usePacienteValidacionAdmision';
import { useAuthStore } from '@/store/useAuthStore';
import { useHistoriasStore, type HistoriaClinica, type SeguimientoClinico } from '@/store/useHistoriasStore';
import { fechaHoyPeruStr, parseFechaDDMMYYYY, type Cita } from '@/data/citasMock';
import { useCitasStore } from '@/store/useCitasStore';
import {
  calcularEdadDesdeFechaNacimiento,
  extraerCodigoTipoDocDeRow,
  filasDesdeRespuestaListado,
  formatearFechaNacimientoDdMmYyyy,
  mapaTipoDocumentoPorNumero,
  normalizarFechaNacimientoIso,
  sincronizarTiposDocumentoEnHistorias,
} from '@/lib/tipoDocumento';
import { fetchApi } from '@/lib/clientFetch';

type Paciente = {
  id: number;
  historiaId?: number;
  nombres: string;
  apellidos: string;
  edad: number;
  tipoDocumento: string;
  dni: string;
  fechaNacimiento: string;
  telefono: string;
  email: string;
  distrito: string;
  diagnostico: string;
  terapeuta: string;
  estado: 'Activo' | 'Inactivo' | 'Alta';
  ultimaCita: string;
  proximaCita: string;
  sesiones: number;
};

type AdmisionApiItem = {
  name?: string;
  lastname?: string;
  apellido_paterno?: string;
  apellido_materno?: string;
  dni?: string | number | null;
  numero_documento?: string | number | null;
  tipo_documento?: string | { codigo?: string } | null;
  tipoDocumento?: string | null;
  birthdate?: string | null;
  age?: string | number | null;
  phone?: string | number | null;
  email?: string | null;
  addres?: string | null;
  address?: string | null;
};

type PacienteApiItem = {
  id?: string | number | null;
  numero_documento?: string | number | null;
  dni?: string | number | null;
  tipo_documento?: string | { codigo?: string } | null;
  tipoDocumento?: string | null;
  nombre?: string | null;
  paterno?: string | null;
  materno?: string | null;
  telefono?: string | number | null;
  correo?: string | null;
  fecha_nacimiento?: string | null;
  edad?: string | number | null;
};

function StatIcon({ tipo }: { tipo: 'total' | 'activos' | 'inactivos' | 'alta' }) {
  if (tipo === 'total') {
    return (
      <svg className="h-6 w-6 text-green-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5V4H2v16h5m10 0v-2a4 4 0 00-4-4H9a4 4 0 00-4 4v2m12 0H7m6-10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    );
  }
  if (tipo === 'activos') {
    return (
      <svg className="h-6 w-6 text-blue-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    );
  }
  if (tipo === 'inactivos') {
    return (
      <svg className="h-6 w-6 text-yellow-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 12H6" />
      </svg>
    );
  }
  return (
    <svg className="h-6 w-6 text-purple-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}

const estadoStyles: Record<string, string> = {
  Activo: 'bg-green-100 text-green-700',
  Inactivo: 'bg-gray-100 text-gray-600',
  Alta: 'bg-blue-100 text-blue-700',
};

function mapEstado(estadoHc: HistoriaClinica['estado']): Paciente['estado'] {
  if (estadoHc === 'Cerrada') return 'Alta';
  if (estadoHc.startsWith('En')) return 'Inactivo';
  return 'Activo';
}

function splitNombreCompleto(nombre: string): { nombres: string; apellidos: string } {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { nombres: parts[0] || 'Paciente', apellidos: '' };
  if (parts.length === 2) {
    return {
      nombres: parts[0],
      apellidos: parts[1],
    };
  }
  return {
    nombres: parts.slice(0, -2).join(' ') || parts[0],
    apellidos: parts.slice(-2).join(' '),
  };
}

function normalizarDni(raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '').trim();
}

function normalizarNombreCompleto(raw: string): string {
  const parts = raw
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '';
  const deduped: string[] = [];
  for (const part of parts) {
    const last = deduped[deduped.length - 1];
    if (last && last.toLowerCase() === part.toLowerCase()) continue;
    deduped.push(part);
  }
  return deduped.join(' ');
}

function obtenerCitasPacientePorDni(dni: string, citas: Cita[]) {
  const dniNorm = normalizarDni(dni);
  const todas = citas.filter((c) => normalizarDni(c.dni) === dniNorm);
  const hoy = parseFechaDDMMYYYY(fechaHoyPeruStr())?.getTime() ?? 0;

  const ordenadas = [...todas].sort((a, b) => {
    const da = parseFechaDDMMYYYY(a.fecha)?.getTime() ?? 0;
    const db = parseFechaDDMMYYYY(b.fecha)?.getTime() ?? 0;
    if (da !== db) return da - db;
    return a.hora.localeCompare(b.hora);
  });

  const ultima = [...ordenadas].reverse().find((c) => (parseFechaDDMMYYYY(c.fecha)?.getTime() ?? 0) <= hoy);
  const proxima = ordenadas.find((c) => (parseFechaDDMMYYYY(c.fecha)?.getTime() ?? 0) >= hoy);

  return {
    ultimaCita: ultima?.fecha ?? '-',
    proximaCita: proxima?.fecha ?? '-',
  };
}

function sesionesPorHistoria(idHistoria: number, seguimientos: SeguimientoClinico[]): number {
  return seguimientos.filter((s) => s.historiaId === idHistoria).length;
}

function fechaSeguimientoMs(raw: string): number {
  const t = new Date(String(raw || '').replace(' ', 'T')).getTime();
  return Number.isFinite(t) ? t : 0;
}

export default function PacientesPage() {
  const router = useRouter();
  const [buscar, setBuscar] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('Todos');
  const [selectedPaciente, setSelectedPaciente] = useState<Paciente | null>(null);
  const [mostrarNuevo, setMostrarNuevo] = useState(false);
  const [mensajeNuevo, setMensajeNuevo] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [admisionByDni, setAdmisionByDni] = useState<Record<string, AdmisionApiItem>>({});
  const [pacienteByDni, setPacienteByDni] = useState<Record<string, PacienteApiItem>>({});

  const usuarioActual = useAuthStore((state) => state.user);
  const citas = useCitasStore((state) => state.citas);
  const historias = useHistoriasStore((state) => state.historias);
  const seguimientos = useHistoriasStore((state) => state.seguimientos);
  const updateHistoria = useHistoriasStore((state) => state.updateHistoria);

  const esAdministrador = useMemo(() => {
    const area = (usuarioActual?.area || '').toLowerCase();
    return area === 'administracion';
  }, [usuarioActual?.area]);

  const cargarBackend = useCallback(async () => {
    try {
      const [admRes, pacRes] = await Promise.all([
        fetchApi('/api/admision', { method: 'GET' }),
        fetchApi('/api/paciente', { method: 'GET' }),
      ]);

      if (admRes.ok) {
        const body = await admRes.json().catch(() => []);
        const rows: AdmisionApiItem[] = Array.isArray(body)
          ? body.filter((x): x is AdmisionApiItem => !!x && typeof x === 'object')
          : [];
        const map: Record<string, AdmisionApiItem> = {};
        for (let i = rows.length - 1; i >= 0; i -= 1) {
          const row = rows[i];
          const dni = normalizarDni(row.dni ?? row.numero_documento ?? '');
          if (!dni || map[dni]) continue;
          map[dni] = row;
        }
        setAdmisionByDni(map);
      }

      if (pacRes.ok) {
        const body = await pacRes.json().catch(() => []);
        const filas = filasDesdeRespuestaListado(body);
        const map: Record<string, PacienteApiItem> = {};
        for (const row of filas) {
          const dni = normalizarDni(row.numero_documento ?? row.dni ?? '');
          if (!dni || map[dni]) continue;
          map[dni] = row as PacienteApiItem;
        }
        sincronizarTiposDocumentoEnHistorias(
          historias,
          mapaTipoDocumentoPorNumero(filas),
          updateHistoria
        );
        setPacienteByDni(map);
      }
    } catch {
      /* mantener datos actuales */
    }
  }, [historias, updateHistoria]);

  useEffect(() => {
    void cargarBackend();
  }, [cargarBackend]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('nuevo') === '1') {
      setMostrarNuevo(true);
      setMensajeNuevo(null);
    }
  }, []);

  const cerrarNuevoPaciente = () => {
    setMostrarNuevo(false);
    setMensajeNuevo(null);
  };

  const onPacienteRegistrado = async (data: PacienteAdmisionCompletado) => {
    await cargarBackend();
    const dni = data.dni.trim();
    setMensajeNuevo({
      tipo: 'ok',
      texto: `Paciente registrado: ${data.nombrePaciente} ${data.apellidoPaterno}. Puede continuar con el seguimiento clínico.`,
    });
    setMostrarNuevo(false);
    router.push(`/dashboard/historias-clinicas/nueva?dni=${encodeURIComponent(dni)}`);
  };

  const pacientesData = useMemo<Paciente[]>(() => {
    const historiaById = new Map<number, HistoriaClinica>();
    historias.forEach((h) => historiaById.set(h.id, h));

    const ultimoSeguimientoByDni = new Map<string, SeguimientoClinico>();
    for (const seg of seguimientos) {
      const historiaSeg = historiaById.get(seg.historiaId);
      const dniSeg = normalizarDni(historiaSeg?.dni);
      if (!dniSeg) continue;
      const prev = ultimoSeguimientoByDni.get(dniSeg);
      if (!prev || fechaSeguimientoMs(seg.fechaHora) >= fechaSeguimientoMs(prev.fechaHora)) {
        ultimoSeguimientoByDni.set(dniSeg, seg);
      }
    }

    const dnis = new Set<string>([
      ...Object.keys(admisionByDni),
      ...Object.keys(pacienteByDni),
      ...historias.map((h) => normalizarDni(h.dni)).filter(Boolean),
    ]);

    return Array.from(dnis).map((dniNorm, idx) => {
      const historia = historias.find((h) => normalizarDni(h.dni) === dniNorm);
      const adm = admisionByDni[dniNorm];
      const pac = pacienteByDni[dniNorm];
      const nombreDesdePaciente = [pac?.nombre, pac?.paterno, pac?.materno].filter(Boolean).join(' ').trim();
      const nombreDesdeAdm = [adm?.name, adm?.lastname || adm?.apellido_paterno, adm?.apellido_materno]
        .filter(Boolean)
        .join(' ')
        .trim();
      const nombreFinal = normalizarNombreCompleto(
        nombreDesdePaciente || nombreDesdeAdm || historia?.paciente || `Paciente ${dniNorm}`
      );
      const partes = splitNombreCompleto(nombreFinal);
      const resumenCitas = obtenerCitasPacientePorDni(dniNorm, citas);
      const fechaNacIso =
        normalizarFechaNacimientoIso(pac?.fecha_nacimiento) ||
        normalizarFechaNacimientoIso(adm?.birthdate);
      let edadFinal = 0;
      if (fechaNacIso) {
        edadFinal = calcularEdadDesdeFechaNacimiento(fechaNacIso);
      }
      if (!edadFinal) {
        const edadPac = Number.parseInt(String(pac?.edad ?? ''), 10);
        if (Number.isFinite(edadPac) && edadPac > 0) edadFinal = edadPac;
      }
      if (!edadFinal) {
        const edadAdm = Number.parseInt(String(adm?.age ?? ''), 10);
        if (Number.isFinite(edadAdm) && edadAdm > 0) edadFinal = edadAdm;
      }
      if (!edadFinal && historia?.edad) edadFinal = historia.edad;
      const idFallback = Number.parseInt(dniNorm.slice(-8), 10) || idx + 1;
      const ultSeg = ultimoSeguimientoByDni.get(dniNorm);
      const diagnosticoDesdeSeg = String(ultSeg?.evaluacion ?? '').trim();
      const diagnosticoDesdeHistoria = String(historia?.diagnostico ?? '').trim();
      const terapeutaDesdeSeg = String(ultSeg?.medico ?? '').trim();
      const terapeutaDesdeHistoria = String(historia?.terapeuta ?? '').trim();
      const tipoDocumento =
        extraerCodigoTipoDocDeRow(pac as Record<string, unknown>) ||
        extraerCodigoTipoDocDeRow(adm as Record<string, unknown>) ||
        (historia?.tipoDocumento ? historia.tipoDocumento.trim().toUpperCase() : '') ||
        'DNI';
      return {
        id: historia?.id ?? idFallback,
        historiaId: historia?.id,
        nombres: partes.nombres,
        apellidos: partes.apellidos,
        edad: edadFinal,
        tipoDocumento,
        dni: historia?.dni || dniNorm,
        fechaNacimiento: fechaNacIso
          ? formatearFechaNacimientoDdMmYyyy(fechaNacIso)
          : adm?.birthdate
            ? formatearFechaNacimientoDdMmYyyy(adm.birthdate)
            : '-',
        telefono:
          String(adm?.phone ?? '').trim() ||
          String(pac?.telefono ?? '').trim() ||
          historia?.telefono ||
          '-',
        email:
          String(adm?.email ?? '').trim() ||
          String(pac?.correo ?? '').trim() ||
          historia?.email ||
          '-',
        distrito: String(adm?.addres ?? adm?.address ?? '').trim() || historia?.distrito || '-',
        diagnostico: diagnosticoDesdeSeg || diagnosticoDesdeHistoria || '-',
        terapeuta: terapeutaDesdeSeg || terapeutaDesdeHistoria || '-',
        estado: historia ? mapEstado(historia.estado) : 'Activo',
        ultimaCita: resumenCitas.ultimaCita,
        proximaCita: resumenCitas.proximaCita,
        sesiones: historia ? sesionesPorHistoria(historia.id, seguimientos) : 0,
      };
    });
  }, [historias, seguimientos, citas, admisionByDni, pacienteByDni]);

  const pacientesFiltrados = useMemo(() => {
    const filtrados = pacientesData.filter((p) => {
      const matchBuscar = `${p.nombres} ${p.apellidos} ${p.dni}`.toLowerCase().includes(buscar.toLowerCase());
      const matchEstado = filtroEstado === 'Todos' || p.estado === filtroEstado;
      return matchBuscar && matchEstado;
    });
    return [...filtrados].sort((a, b) => b.id - a.id);
  }, [buscar, filtroEstado, pacientesData]);

  useEffect(() => {
    if (selectedPaciente && !pacientesFiltrados.some((p) => p.id === selectedPaciente.id)) {
      setSelectedPaciente(null);
    }
  }, [pacientesFiltrados, selectedPaciente]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Pacientes</h1>
          <p className="text-sm text-gray-500 mt-1">
            Registre niños y adolescentes con validación e ingreso; el seguimiento terapéutico se realiza en Expedientes terapéuticos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (mostrarNuevo ? cerrarNuevoPaciente() : setMostrarNuevo(true))}
          className={`px-5 py-2.5 rounded-xl text-sm font-medium shadow-sm shrink-0 transition-all ${
            mostrarNuevo
              ? 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              : 'bg-green-600 text-white hover:bg-green-700'
          }`}
        >
          {mostrarNuevo ? 'Cerrar formulario' : '+ Agregar nuevo paciente'}
        </button>
      </div>

      {mensajeNuevo && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            mensajeNuevo.tipo === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {mensajeNuevo.texto}
        </div>
      )}

      {mostrarNuevo && (
        <div className="bg-white rounded-2xl border border-green-200 shadow-sm p-4 md:p-6">
          <PacienteValidacionAdmisionWizard
            onCompletado={(data) => void onPacienteRegistrado(data)}
            onCancelar={cerrarNuevoPaciente}
          />
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total pacientes', value: pacientesData.length.toString(), tipo: 'total' as const, bg: 'from-green-50 to-green-100/50', textColor: 'text-green-700' },
          { label: 'Activos', value: pacientesData.filter((p) => p.estado === 'Activo').length.toString(), tipo: 'activos' as const, bg: 'from-blue-50 to-blue-100/50', textColor: 'text-blue-700' },
          { label: 'Inactivos', value: pacientesData.filter((p) => p.estado === 'Inactivo').length.toString(), tipo: 'inactivos' as const, bg: 'from-yellow-50 to-yellow-100/50', textColor: 'text-yellow-700' },
          { label: 'Dados de alta', value: pacientesData.filter((p) => p.estado === 'Alta').length.toString(), tipo: 'alta' as const, bg: 'from-purple-50 to-purple-100/50', textColor: 'text-purple-700' },
        ].map((stat, i) => (
          <div key={i} className={`bg-gradient-to-br ${stat.bg} border border-gray-100 rounded-2xl p-4 shadow-sm`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
                <p className={`text-2xl font-bold mt-1 ${stat.textColor}`}>{stat.value}</p>
              </div>
              <span aria-hidden>
                <StatIcon tipo={stat.tipo} />
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 flex-1">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Buscar por nombre o documento..."
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            className="flex-1 text-sm outline-none bg-transparent"
          />
        </div>
        <div className="flex items-center gap-2">
          {['Todos', 'Activo', 'Inactivo', 'Alta'].map((e) => (
            <button
              key={e}
              onClick={() => setFiltroEstado(e)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                filtroEstado === e
                  ? 'bg-green-600 text-white shadow-md'
                  : 'bg-white text-gray-600 border border-gray-200 hover:border-green-300'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80">
                <tr className="text-gray-500 text-xs uppercase tracking-wider">
                  <th className="p-4 text-left font-medium">Paciente</th>
                  <th className="p-4 text-left font-medium">Edad</th>
                  <th className="p-4 text-left font-medium">Diagnóstico</th>
                  <th className="p-4 text-left font-medium">Terapeuta</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {pacientesFiltrados.map((p) => (
                  <tr
                    key={p.id}
                    className={`border-t border-gray-50 hover:bg-green-50/30 cursor-pointer transition-colors duration-150 ease-out active:bg-green-50/50 ${
                      selectedPaciente?.id === p.id ? 'bg-green-50/50 ring-1 ring-inset ring-green-200/60' : ''
                    }`}
                    onClick={() => setSelectedPaciente(p)}
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                          {(p.nombres[0] || 'P')}{(p.apellidos[0] || '')}
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">{p.nombres} {p.apellidos}</p>
                          <p className="text-xs text-gray-400">{p.tipoDocumento}: {p.dni}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-gray-600">{p.edad} años</td>
                    <td className="p-4 text-gray-600 max-w-[180px] truncate" title={p.diagnostico}>{p.diagnostico}</td>
                    <td className="p-4 text-gray-600">{p.terapeuta}</td>
                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[p.estado]}`}>
                        {p.estado}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start lg:max-h-[min(100dvh-5rem,56rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-0.5 [scrollbar-gutter:stable]">
          {selectedPaciente ? (
            <div key={selectedPaciente.dni} className="dashboard-panel-enter space-y-4">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 transition-shadow duration-200 hover:shadow-md">
                <div className="text-center mb-5">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-xl font-bold text-white mx-auto shadow-lg">
                    {(selectedPaciente.nombres[0] || 'P')}{(selectedPaciente.apellidos[0] || '')}
                  </div>
                  <h3 className="font-semibold text-gray-800 mt-3">{selectedPaciente.nombres} {selectedPaciente.apellidos}</h3>
                  <span className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[selectedPaciente.estado]}`}>
                    {selectedPaciente.estado}
                  </span>
                </div>

                <div className="space-y-3">
                  {[
                    { label: selectedPaciente.tipoDocumento || 'DNI', value: selectedPaciente.dni },
                    { label: 'Fecha de nacimiento', value: selectedPaciente.fechaNacimiento },
                    { label: 'Edad', value: `${selectedPaciente.edad} años` },
                    { label: 'Teléfono', value: selectedPaciente.telefono },
                    { label: 'Distrito', value: selectedPaciente.distrito },
                    { label: 'Diagnóstico', value: selectedPaciente.diagnostico },
                    { label: 'Terapeuta', value: selectedPaciente.terapeuta },
                    { label: 'Visitas registradas', value: selectedPaciente.sesiones.toString() },
                  ].map((item, i) => (
                    <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0">
                      <span className="text-xs text-gray-400">{item.label}</span>
                      <span className="text-sm font-medium text-gray-700">{item.value}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 mt-5">
                  <Link
                    href={`/dashboard/pacientes/${selectedPaciente.dni}/historia-clinica`}
                    className="min-w-[8rem] flex-1 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors duration-200 text-center"
                  >
                    Ver historial
                  </Link>
                  {esAdministrador ? (
                    selectedPaciente.historiaId ? (
                      <Link
                        href={`/dashboard/historias-clinicas/editar/${selectedPaciente.historiaId}`}
                        className="min-w-[8rem] flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors duration-200 text-center"
                      >
                        Editar
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="Sin expediente terapéutico asociado"
                        className="flex-1 px-4 py-2 bg-gray-100 text-gray-400 rounded-xl text-sm font-medium cursor-not-allowed"
                      >
                        Editar
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled
                      title="Solo el administrador puede editar pacientes"
                      className="flex-1 px-4 py-2 bg-gray-100 text-gray-400 rounded-xl text-sm font-medium cursor-not-allowed flex items-center justify-center gap-1.5"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0-1.657-1.343-3-3-3S6 9.343 6 11m12 0a6 6 0 11-12 0 6 6 0 0112 0zM9 11V7a3 3 0 116 0v4" />
                      </svg>
                      Editar
                    </button>
                  )}
                </div>
                {!esAdministrador && (
                  <p className="text-[11px] text-gray-400 mt-2 text-center">
                    La edición de pacientes está restringida al rol <strong>Administrador</strong>.
                  </p>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 transition-shadow duration-200 hover:shadow-md">
                <h3 className="font-semibold text-gray-700 text-sm mb-3">Últimas citas</h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm p-2 rounded-lg bg-gray-50">
                    <span className="text-gray-600">Última cita</span>
                    <span className="font-medium text-gray-700">{selectedPaciente.ultimaCita}</span>
                  </div>
                  <div className="flex justify-between text-sm p-2 rounded-lg bg-green-50">
                    <span className="text-gray-600">Próxima cita</span>
                    <span className="font-medium text-green-700">{selectedPaciente.proximaCita}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-700">
                <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <h3 className="font-semibold text-gray-700 mb-1">Selecciona un paciente</h3>
              <p className="text-sm text-gray-400">
                Haz clic en un paciente de la tabla para ver su información detallada.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

