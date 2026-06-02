'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PacienteCombobox } from '@/components/ui/PacienteCombobox';
import { ExpedienteDocumentacionTab } from '@/components/historia-clinica/ExpedienteDocumentacionTab';
import { ResultadoAtencionDetalle } from '@/components/historia-clinica/ResultadoAtencionDetalle';
import { usePacientesRegistrados } from '@/hooks/usePacientesRegistrados';
import {
  expedienteTerapeuticoVacio,
  historiaParchesDesdeExpediente,
  parseExpedienteJson,
  type ExpedienteTerapeutico,
} from '@/lib/expedienteTerapeutico';
import {
  guardarExpedienteDocumentacionSesion,
  leerExpedienteDocumentacionSesion,
} from '@/lib/expedienteDocumentacionSesion';
import {
  etiquetaConsultaEnLista,
  listarConsultasPaciente,
  resolverPacienteIdPorDni,
  type ConsultaPacienteItem,
} from '@/lib/consultaApi';
import {
  exportarPdfExpedienteCompleto,
  exportarPdfResultadoSeleccionado,
} from '@/lib/historiaClinicaPdf';
import { consentimientosCompletos, validarDocumentacionExpediente } from '@/lib/expedienteWizard';
import {
  etiquetaResultadoEnLista,
  listarResultadosPorPaciente,
  listarResultadosSeguimiento,
  type ResultadoItem,
} from '@/lib/resultadoApi';
import {
  normalizarDniPaciente,
  type PacienteRegistradoItem,
} from '@/lib/pacientesRegistrados';
import { EXPEDIENTE_DESCRIPCION, NAV } from '@/lib/terminologiaMoliRie';
import { useHistoriasStore } from '@/store/useHistoriasStore';

function InformesConsentimientosPageContent() {
  const searchParams = useSearchParams();
  const dniParam = searchParams.get('dni')?.trim() ?? '';
  const consultaParam = searchParams.get('consultaId')?.trim() ?? '';

  const { historias, updateHistoria } = useHistoriasStore();
  const {
    items: pacientesBd,
    cargando: cargandoPacientesBd,
    error: errorPacientesBd,
  } = usePacientesRegistrados();
  const [pacienteKey, setPacienteKey] = useState('');
  const [dniSeleccionado, setDniSeleccionado] = useState(dniParam);
  const [pacienteId, setPacienteId] = useState('');
  const inicializadoDesdeUrl = useRef(false);
  const [consultas, setConsultas] = useState<ConsultaPacienteItem[]>([]);
  const [consultaId, setConsultaId] = useState(consultaParam);
  const [resultadosConsulta, setResultadosConsulta] = useState<ResultadoItem[]>([]);
  const [todosResultadosPaciente, setTodosResultadosPaciente] = useState<ResultadoItem[]>([]);
  const [resultadoIndice, setResultadoIndice] = useState(0);
  const [expediente, setExpediente] = useState<ExpedienteTerapeutico>(expedienteTerapeuticoVacio);
  const [saveOk, setSaveOk] = useState('');
  const [saveError, setSaveError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [cargandoResultados, setCargandoResultados] = useState(false);
  const [isPdfLoading, setIsPdfLoading] = useState<'resultado' | 'expediente' | null>(null);

  const pacienteSeleccionado = useMemo(
    () => pacientesBd.find((p) => p.key === pacienteKey) ?? null,
    [pacientesBd, pacienteKey]
  );

  const historiaActiva = useMemo(() => {
    const dniNorm = normalizarDniPaciente(dniSeleccionado);
    if (!dniNorm) return null;
    return historias.find((h) => normalizarDniPaciente(h.dni) === dniNorm) ?? null;
  }, [historias, dniSeleccionado]);

  const resultadoSeleccionado = resultadosConsulta[resultadoIndice] ?? null;
  const consentimientosOk = consentimientosCompletos(expediente);

  const cargarExpediente = useCallback(
    (dni: string) => {
      const sesion = leerExpedienteDocumentacionSesion();
      if (sesion?.dni.trim() === dni.trim()) {
        setExpediente(sesion.expediente);
        return;
      }
      const h = historias.find((x) => x.dni?.trim() === dni.trim());
      if (h?.expedienteJson?.trim()) {
        setExpediente(parseExpedienteJson(h.expedienteJson));
        return;
      }
      setExpediente(expedienteTerapeuticoVacio());
    },
    [historias]
  );

  const cargarResultadosConsulta = useCallback(
    async (cid: string, pid: string, dni: string) => {
      if (!cid.trim()) {
        setResultadosConsulta([]);
        setResultadoIndice(0);
        return;
      }
      setCargandoResultados(true);
      try {
        const lista = await listarResultadosSeguimiento({
          consultaId: cid,
          pacienteId: pid,
          dni,
        });
        const sorted = [...lista].sort((a, b) => {
          const aMs = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
          const bMs = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
          return aMs - bMs;
        });
        setResultadosConsulta(sorted);
        setResultadoIndice(sorted.length > 0 ? sorted.length - 1 : 0);
      } catch {
        setResultadosConsulta([]);
        setResultadoIndice(0);
      } finally {
        setCargandoResultados(false);
      }
    },
    []
  );

  const cargarTodosResultadosPaciente = useCallback(async (pid: string, dni: string) => {
    if (!pid.trim() && !dni.trim()) {
      setTodosResultadosPaciente([]);
      return;
    }
    try {
      const lista = await listarResultadosPorPaciente({ pacienteId: pid, dni });
      setTodosResultadosPaciente(lista);
    } catch {
      setTodosResultadosPaciente([]);
    }
  }, []);

  const cargarPacienteYConsultas = useCallback(
    async (paciente: PacienteRegistradoItem | null, consultaPreferida?: string) => {
      if (!paciente) {
        setPacienteKey('');
        setDniSeleccionado('');
        setPacienteId('');
        setConsultas([]);
        setConsultaId('');
        setResultadosConsulta([]);
        setTodosResultadosPaciente([]);
        return;
      }
      const dniTrim = paciente.dni.trim();
      setPacienteKey(paciente.key);
      setDniSeleccionado(dniTrim);
      setCargando(true);
      setSaveError('');
      try {
        const pid =
          paciente.backendId?.trim() ||
          (await resolverPacienteIdPorDni(
            dniTrim,
            paciente.tipoDocumentoId ?? undefined,
            paciente.tipoDocumento
          )) ||
          '';
        if (!pid) {
          setPacienteId('');
          setConsultas([]);
          setConsultaId('');
          setResultadosConsulta([]);
          setTodosResultadosPaciente([]);
          setSaveError(
            'Paciente no encontrado en el sistema. Verifique admisión en la pestaña Pacientes.'
          );
          return;
        }
        setPacienteId(pid);
        const lista = await listarConsultasPaciente(pid);
        setConsultas(lista);
        const cid =
          consultaPreferida && lista.some((c) => c.id === consultaPreferida)
            ? consultaPreferida
            : lista[0]?.id ?? '';
        setConsultaId(cid);
        cargarExpediente(dniTrim);
        await cargarTodosResultadosPaciente(pid, dniTrim);
        await cargarResultadosConsulta(cid, pid, dniTrim);
      } catch {
        setSaveError('No se pudo cargar las atenciones del paciente.');
      } finally {
        setCargando(false);
      }
    },
    [cargarExpediente, cargarResultadosConsulta, cargarTodosResultadosPaciente]
  );

  useEffect(() => {
    if (cargandoPacientesBd || inicializadoDesdeUrl.current) return;

    const sesion = leerExpedienteDocumentacionSesion();
    const dniBuscar = normalizarDniPaciente(sesion?.dni ?? dniParam);
    if (!dniBuscar) return;

    const paciente =
      pacientesBd.find((p) => p.key === dniBuscar) ??
      pacientesBd.find((p) => normalizarDniPaciente(p.dni) === dniBuscar);
    if (!paciente) return;

    inicializadoDesdeUrl.current = true;
    void cargarPacienteYConsultas(paciente, sesion?.consultaId ?? consultaParam);
  }, [
    cargandoPacientesBd,
    pacientesBd,
    dniParam,
    consultaParam,
    cargarPacienteYConsultas,
  ]);

  useEffect(() => {
    if (!consultaId.trim() || !dniSeleccionado.trim()) return;
    void cargarResultadosConsulta(consultaId, pacienteId, dniSeleccionado);
  }, [consultaId, pacienteId, dniSeleccionado, cargarResultadosConsulta]);

  const handleSeleccionPaciente = (paciente: PacienteRegistradoItem | null) => {
    setSaveOk('');
    setSaveError('');
    void cargarPacienteYConsultas(paciente);
  };

  const handleCambioConsulta = (cid: string) => {
    setConsultaId(cid);
    setResultadoIndice(0);
  };

  const persistir = () => {
    if (!dniSeleccionado.trim()) {
      setSaveError('Seleccione un paciente.');
      return false;
    }
    const parches = historiaParchesDesdeExpediente(expediente);
    const existente = historias.find((h) => h.dni?.trim() === dniSeleccionado.trim());
    if (existente) {
      updateHistoria(existente.id, parches);
    } else {
      setSaveError('Registre primero el expediente del paciente.');
      return false;
    }
    const sesion = leerExpedienteDocumentacionSesion();
    guardarExpedienteDocumentacionSesion({
      dni: dniSeleccionado.trim(),
      consultaId: consultaId || undefined,
      expediente,
      cieCodigo: expediente.diagnostico.codigoCieDsm || sesion?.cieCodigo || '',
      cieNombre: sesion?.cieNombre || '',
      origen: 'standalone',
    });
    return true;
  };

  const handleDescargarPdfResultado = () => {
    if (!historiaActiva || !resultadoSeleccionado) {
      setSaveError('Seleccione un resultado de la atención.');
      return;
    }
    if (!persistir()) return;
    setIsPdfLoading('resultado');
    setSaveError('');
    try {
      exportarPdfResultadoSeleccionado(historiaActiva, resultadoSeleccionado, resultadoIndice);
      setSaveOk(`PDF de resultados descargado (resultado ${resultadoIndice + 1}).`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'No se pudo generar el PDF del resultado.');
    } finally {
      setIsPdfLoading(null);
    }
  };

  const handleDescargarPdfExpedienteCompleto = async () => {
    if (!historiaActiva) {
      setSaveError('No hay historia clínica vinculada a este paciente.');
      return;
    }
    const err = validarDocumentacionExpediente(expediente);
    if (err) {
      setSaveError(err);
      return;
    }
    if (!persistir()) return;
    setIsPdfLoading('expediente');
    setSaveError('');
    try {
      const resultado = await exportarPdfExpedienteCompleto(historiaActiva, todosResultadosPaciente);
      setSaveOk(
        resultado.uploadMensaje
          ? `Expediente completo descargado (${todosResultadosPaciente.length} resultados). ${resultado.uploadMensaje}`
          : `Expediente clínico completo descargado con ${todosResultadosPaciente.length} resultado(s).`
      );
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'No se pudo generar el expediente PDF.');
    } finally {
      setIsPdfLoading(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">{NAV.informesConsentimientos}</h1>
        <p className="text-sm text-gray-600 mt-1">{EXPEDIENTE_DESCRIPCION}</p>
      </div>

      <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm space-y-4">
        <PacienteCombobox
          label="Buscar paciente"
          items={pacientesBd}
          cargando={cargandoPacientesBd}
          valueKey={pacienteKey}
          onChange={handleSeleccionPaciente}
          placeholder="Escriba nombre o documento y pulse la lupa…"
          hint="Escriba para filtrar, pulse la lupa verde o la flecha para ver el listado y elegir un paciente."
        />
        {errorPacientesBd ? (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
            {errorPacientesBd}
          </p>
        ) : null}

        {pacienteSeleccionado ? (
          <p className="text-xs text-gray-500">
            {pacienteSeleccionado.nombreCompleto} · {pacienteSeleccionado.tipoDocumento}{' '}
            {pacienteSeleccionado.dni}
            {pacienteId ? (
              <>
                {' '}
                · ID sistema <span className="font-mono">{pacienteId.slice(0, 8)}…</span>
              </>
            ) : null}
          </p>
        ) : null}

        {cargando ? (
          <p className="text-sm text-gray-500">Cargando atenciones…</p>
        ) : consultas.length > 0 ? (
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Atención / sesión
            </label>
            <select
              className="w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
              value={consultaId}
              onChange={(e) => handleCambioConsulta(e.target.value)}
            >
              {consultas.map((c, i) => (
                <option key={c.id} value={c.id}>
                  {etiquetaConsultaEnLista(c, i)}
                </option>
              ))}
            </select>
          </div>
        ) : pacienteKey ? (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
            No hay atenciones (consultas) registradas para este paciente en la base de datos.
          </p>
        ) : null}

        {consultaId && (
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Resultado de esta atención
            </label>
            {cargandoResultados ? (
              <p className="text-sm text-gray-500">Cargando resultados…</p>
            ) : resultadosConsulta.length > 0 ? (
              <select
                className="w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 font-medium text-blue-900"
                value={String(resultadoIndice)}
                onChange={(e) => setResultadoIndice(Number(e.target.value))}
              >
                {resultadosConsulta.map((r, i) => (
                  <option key={`${r.id}-${i}`} value={i}>
                    {etiquetaResultadoEnLista(r, i)}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                Esta atención no tiene resultados registrados en el sistema.
              </p>
            )}
          </div>
        )}

        {historiaActiva ? (
          <p className="text-xs text-gray-500">
            Expediente local <span className="font-mono">{historiaActiva.codigo}</span>
            {consultaId ? (
              <>
                {' '}
                · consulta <span className="font-mono">{consultaId.slice(0, 8)}…</span>
              </>
            ) : null}
            {todosResultadosPaciente.length > 0 ? (
              <> · {todosResultadosPaciente.length} resultado(s) en total</>
            ) : null}
          </p>
        ) : pacienteKey ? (
          <p className="text-xs text-amber-800">
            Sin expediente terapéutico local; puede ver resultados de la atención. Los PDFs del
            expediente requieren historia clínica en Expedientes terapéuticos.
          </p>
        ) : null}
      </section>

      {consultaId ? (
        <ResultadoAtencionDetalle resultado={resultadoSeleccionado} indice={resultadoIndice} />
      ) : null}

      {dniSeleccionado.trim() ? (
        <ExpedienteDocumentacionTab
          value={expediente}
          onChange={setExpediente}
          disabled={!dniSeleccionado.trim()}
        />
      ) : (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center text-sm text-gray-500">
          Seleccione un paciente para gestionar informes y consentimientos.
        </div>
      )}

      {dniSeleccionado.trim() ? (
        <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap gap-3 justify-end">
            <button
              type="button"
              disabled={!resultadoSeleccionado || isPdfLoading !== null}
              onClick={handleDescargarPdfResultado}
              className="px-5 py-2.5 rounded-xl border border-blue-600 text-blue-700 text-sm font-semibold hover:bg-blue-50 disabled:opacity-50"
            >
              {isPdfLoading === 'resultado'
                ? 'Generando PDF…'
                : 'Descargar PDF de resultados'}
            </button>
            <button
              type="button"
              disabled={!historiaActiva || isPdfLoading !== null}
              onClick={() => void handleDescargarPdfExpedienteCompleto()}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50"
            >
              {isPdfLoading === 'expediente'
                ? 'Generando PDF…'
                : 'Descargar PDF completo'}
            </button>
          </div>
          {!consentimientosOk ? (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
              Para el PDF completo, marque los tres consentimientos (sección 12).
            </p>
          ) : null}
        </section>
      ) : null}

      {saveOk ? (
        <p className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-xl px-4 py-2">
          {saveOk}
        </p>
      ) : null}
      {saveError ? (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2">
          {saveError}
        </p>
      ) : null}

      <Link
        href="/dashboard/historias-clinicas"
        className="text-sm text-gray-600 hover:text-green-700 font-medium"
      >
        ← Expedientes terapéuticos
      </Link>
    </div>
  );
}

export default function InformesConsentimientosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[12rem] items-center justify-center text-sm text-gray-500">
          Cargando informes y consentimientos…
        </div>
      }
    >
      <InformesConsentimientosPageContent />
    </Suspense>
  );
}
