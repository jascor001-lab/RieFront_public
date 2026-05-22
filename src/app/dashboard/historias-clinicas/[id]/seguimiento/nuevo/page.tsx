'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { normalizarCodigoEvolucion, type EvolucionApiItem } from '@/lib/evolucionBd';
import {
  listarResultadosSeguimiento,
  resolverUltimaConsultaId,
} from '@/lib/resultadoApi';
import SeguimientoResultadosSection from '@/components/historia-clinica/SeguimientoResultadosSection';
import { exportarPdfHistoriaClinica } from '@/lib/historiaClinicaPdf';
import { fetchMapaTipoDocumentoPorNumero } from '@/lib/tipoDocumento';
import RegistroInicialSeguimientoForm from '@/components/historia-clinica/RegistroInicialSeguimientoForm';
import { AnimatedTabPanel, type TabMotionDirection } from '@/components/ui/AnimatedTabPanel';
import { StepTabNav } from '@/components/ui/StepTabNav';
import { cargarRegistroSeguimientoPorDni } from '@/lib/registroSeguimientoApi';
import {
  registroSeguimientoVacio,
  type RegistroSeguimientoInput,
} from '@/lib/registroSeguimientoBd';

type PanelSeguimientoTab = 'registro' | 'resultado';

type EvolucionItem = EvolucionApiItem;

export default function NuevoSeguimientoPage({ params }: { params: { id: string } }) {
  const historiaId = parseInt(params.id, 10);

  const { historias, updateHistoria } = useHistoriasStore();
  const [pdfStatus, setPdfStatus] = useState<{ tipo: 'ok' | 'pendiente' | 'error' | 'info'; mensaje: string } | null>(null);
  const [generandoPdf, setGenerandoPdf] = useState<'individual' | 'completo' | null>(null);

  const historia = useMemo(
    () => historias.find((h) => h.id === historiaId),
    [historias, historiaId]
  );
  const [isLoadingSeguimiento, setIsLoadingSeguimiento] = useState(false);
  const [seguimientoError, setSeguimientoError] = useState('');
  const [isModoNuevoSeguimiento, setIsModoNuevoSeguimiento] = useState(false);
  const [seguimientosBd, setSeguimientosBd] = useState<EvolucionItem[]>([]);
  const [seguimientoSuccess, setSeguimientoSuccess] = useState('');
  const [panelSeguimientoTab, setPanelSeguimientoTab] = useState<PanelSeguimientoTab>('resultado');
  const [panelDirection, setPanelDirection] = useState<TabMotionDirection>('forward');
  const panelSteps: PanelSeguimientoTab[] = ['registro', 'resultado'];
  const [consultaActivaId, setConsultaActivaId] = useState('');

  const navigatePanel = (next: PanelSeguimientoTab) => {
    const prev = panelSteps.indexOf(panelSeguimientoTab);
    const nxt = panelSteps.indexOf(next);
    setPanelDirection(nxt >= prev ? 'forward' : 'back');
    setPanelSeguimientoTab(next);
  };

  /** En modo nuevo seguimiento solo se edita el resultado; la consulta ya fue registrada antes. */
  const handlePanelChange = (next: PanelSeguimientoTab) => {
    if (isModoNuevoSeguimiento && next === 'registro') return;
    navigatePanel(next);
  };
  const [registroSeguimiento, setRegistroSeguimiento] =
    useState<RegistroSeguimientoInput>(registroSeguimientoVacio);
  const seguimientosBdRef = useRef<EvolucionItem[]>([]);

  useEffect(() => {
    const dniHistoria = historia?.dni?.trim();
    if (!dniHistoria) return;
    let cancelled = false;
    void fetchMapaTipoDocumentoPorNumero().then((mapa) => {
      const codigo = mapa[dniHistoria];
      if (!codigo || cancelled) return;
      if ((historia?.tipoDocumento || '').toUpperCase() !== codigo) {
        updateHistoria(historiaId, { tipoDocumento: codigo });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [historia?.dni, historia?.tipoDocumento, historiaId, updateHistoria]);

  const tipoDocumentoLabel = (historia?.tipoDocumento || 'DNI').toUpperCase();

  useEffect(() => {
    seguimientosBdRef.current = seguimientosBd;
  }, [seguimientosBd]);

  useEffect(() => {
    if (!historia?.dni) return;
    const dni = historia.dni.trim();
    void (async () => {
      const cargado = await cargarRegistroSeguimientoPorDni(dni);
      if (cargado) {
        setRegistroSeguimiento({ ...cargado, dni });
      } else {
        setRegistroSeguimiento({ ...registroSeguimientoVacio(), dni });
      }
      const cid = await resolverUltimaConsultaId({ dni });
      if (cid) setConsultaActivaId(cid);
      const lista = await listarResultadosSeguimiento({ consultaId: cid ?? undefined, dni });
      setSeguimientosBd(
        lista.map((r) => ({
          id: r.id,
          diagnostico: r.diagnostico,
          observaciones: r.indicaciones,
          tipo_atencion: r.tipoResultado,
          area_procedencia: r.servicioDerivado,
          fecha_hora: r.fechaCreacion,
        }))
      );
      setIsModoNuevoSeguimiento(lista.length === 0);
      if (lista.length === 0) {
        setPanelSeguimientoTab('resultado');
        setPanelDirection('forward');
      }
    })();
  }, [historia?.dni]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
  };

  const handleGenerarNuevoSeguimiento = () => {
    setIsModoNuevoSeguimiento(true);
    navigatePanel('resultado');
    setSeguimientoError('');
    setSeguimientoSuccess('Complete el resultado clínico. La consulta ya está registrada y no se puede modificar aquí.');
  };

  /** Cambia el Estado de Historia Clínica desde la pantalla de Seguimiento. */
  const handleCambiarEstadoHc = useCallback(
    (nuevoEstado: 'Activa' | 'En revisión' | 'Cerrada') => {
      if (!historia) return;
      if (nuevoEstado === historia.estado) return;
      updateHistoria(historia.id, {
        estado: nuevoEstado,
        ultimaActualizacion: new Date().toLocaleDateString('es-PE', { timeZone: 'America/Lima' }),
      });
      setPdfStatus({
        tipo: 'info',
        mensaje: `Estado de la HC actualizado a "${nuevoEstado}".`,
      });
    },
    [historia, updateHistoria]
  );

  /** Genera y descarga (e intenta subir) el PDF de la historia. Si recibe un id, exporta solo esa evolución. */
  const handleDescargarPdf = useCallback(
    async (modo: 'individual' | 'completo') => {
      if (!historia) return;
      if (modo === 'individual' && seguimientosBd.length === 0) {
        setPdfStatus({
          tipo: 'error',
          mensaje: 'No hay resultados para exportar en PDF individual.',
        });
        return;
      }
      try {
        setGenerandoPdf(modo);
        setPdfStatus({ tipo: 'info', mensaje: 'Generando PDF...' });
        const ultimo = seguimientosBd[seguimientosBd.length - 1];
        const idEv =
          modo === 'individual' && ultimo
            ? normalizarCodigoEvolucion(ultimo.id_evolucion) ||
              normalizarCodigoEvolucion(String(ultimo.id ?? ''))
            : null;
        const resultado = await exportarPdfHistoriaClinica({
          historia,
          evoluciones: seguimientosBd,
          soloEvolucionId: idEv ?? null,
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
    [historia, seguimientosBd]
  );

  if (!historia) {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Historia Clínica no encontrada.</p>
        <Link href="/dashboard/historias-clinicas" className="text-green-600 font-medium hover:underline mt-4 inline-block">
          Volver
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header section w/ back button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/dashboard/historias-clinicas" className="inline-flex items-center text-sm font-medium text-green-600 hover:text-green-800 mb-2 transition-colors">
            <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            Volver a Historias Clínicas
          </Link>
          <h1 className="text-2xl font-bold text-gray-800">Seguimiento clínico / Resultados</h1>
          <p className="text-sm text-gray-500 mt-1">
            Paciente: <span className="font-semibold text-gray-700">{historia.paciente}</span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

        {/* I. DATOS DEL PACIENTE (INFO BOX) */}
        <div className="bg-gradient-to-r from-emerald-50 to-green-50 px-6 py-5 border-b border-green-100/50">
          <h3 className="text-xs font-bold text-green-900 uppercase tracking-widest mb-4">Información de Referencia</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-green-800 uppercase tracking-wider mb-1">Código de Historia</label>
              <input
                type="text"
                value={historia.codigo}
                readOnly
                className="bg-white/80 text-gray-700 px-3 py-2 rounded-lg text-sm border-gray-200 border font-mono font-bold w-full cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-800 uppercase tracking-wider mb-1">
                {tipoDocumentoLabel} del Paciente
              </label>
              <input
                type="text"
                value={historia.dni || 'No registrado'}
                readOnly
                className="bg-white/80 text-gray-700 px-3 py-2 rounded-lg text-sm border-gray-200 border font-mono font-bold w-full cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-800 uppercase tracking-wider mb-1">
                ID de consulta (consulta_id)
              </label>
              <input
                type="text"
                value={consultaActivaId || '— Registre la consulta en el paso 1 —'}
                readOnly
                className="bg-green-100/50 text-green-700 px-3 py-2 rounded-lg text-sm border-green-200 border font-mono font-bold w-full cursor-not-allowed"
              />
              <p className="text-[11px] text-green-800 mt-1 leading-snug">
                Los resultados se vinculan a esta consulta en <span className="font-mono">POST /resultado</span>.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 md:p-8 space-y-8">
          {(isLoadingSeguimiento || seguimientoError || seguimientoSuccess) && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                isLoadingSeguimiento
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : seguimientoError
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-green-50 border-green-200 text-green-700'
              }`}
            >
              {isLoadingSeguimiento
                ? `Buscando seguimiento clínico existente por ${tipoDocumentoLabel}...`
                : seguimientoError || seguimientoSuccess}
            </div>
          )}

          <section className="rounded-xl border border-green-100 bg-green-50/40 px-4 py-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-800">
                  Resultados clínicos{seguimientosBd.length > 0 ? ` · ${seguimientosBd.length}` : ''}
                </h3>
                <p className="text-xs text-gray-600 mt-1">
                  Registre y consulte resultados en la pestaña 2 (modelo <span className="font-mono">Resultado</span>).
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerarNuevoSeguimiento}
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-green-600 bg-white px-5 py-2.5 text-sm font-bold text-green-700 shadow-sm transition-colors hover:bg-green-600 hover:text-white"
              >
                + Agregar resultado
              </button>
            </div>
            {!consultaActivaId && !isLoadingSeguimiento ? (
              <p className="mt-3 text-sm text-amber-900">
                Falta <span className="font-mono">consulta_id</span>. Registre la consulta en el paso 1 antes del resultado.
              </p>
            ) : null}
          </section>

          {/* SECCIÓN: ESTADO DE LA HC + EXPORTAR PDF */}
          <section className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 space-y-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-800">Estado de la Historia Clínica</h3>
                <p className="text-xs text-gray-600 mt-0.5">
                  Por defecto se mantiene <strong>Activa</strong>. Aquí puedes cambiarlo según el avance del paciente con el especialista.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-emerald-200 bg-white shadow-sm overflow-hidden">
                {(['Activa', 'En revisión', 'Cerrada'] as const).map((opt) => {
                  const activo = historia.estado === opt;
                  return (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => handleCambiarEstadoHc(opt)}
                      className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                        activo
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-emerald-100 pt-4">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-gray-800">Reporte PDF de la historia</h3>
                  <p className="text-xs text-gray-600 mt-0.5">
                    El PDF resume <strong>admisión</strong>, <strong>consulta</strong> y <strong>resultados</strong> registrados.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => handleDescargarPdf('individual')}
                    disabled={!!generandoPdf || seguimientosBd.length === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-white px-4 py-2 text-xs font-bold text-emerald-700 shadow-sm transition-colors hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {generandoPdf === 'individual' ? 'Generando...' : 'Descargar PDF del último resultado'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDescargarPdf('completo')}
                    disabled={!!generandoPdf || seguimientosBd.length === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {generandoPdf === 'completo' ? 'Generando...' : 'Descargar PDF completo'}
                  </button>
                </div>
              </div>
              {pdfStatus && (
                <div
                  className={`mt-3 rounded-lg px-3 py-2 text-xs ${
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
          </section>

          {isModoNuevoSeguimiento && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              Modo <strong>nuevo seguimiento</strong>: la <strong>consulta</strong> ya fue registrada (solo lectura).
              Complete el <strong>resultado clínico</strong> en la pestaña 2 (<span className="font-mono">POST /resultado</span>).
            </div>
          )}

          <StepTabNav<PanelSeguimientoTab>
            steps={[
              {
                id: 'registro',
                label: '1. Consulta',
                disabled: isModoNuevoSeguimiento,
              },
              {
                id: 'resultado',
                label: '2. Resultados clínicos',
                disabled: !consultaActivaId && !isModoNuevoSeguimiento,
              },
            ]}
            active={panelSeguimientoTab}
            onChange={handlePanelChange}
          />

          <div className="relative min-h-[360px] overflow-hidden pt-2">
          {panelSeguimientoTab === 'registro' && (
            <AnimatedTabPanel panelKey="registro" direction={panelDirection}>
            <section className="rounded-xl border border-gray-100 bg-white p-4 space-y-4">
              <p className="text-sm text-gray-600">
                Datos de la consulta registrados previamente. Para modificarlos, use el flujo de nueva historia
                clínica.
              </p>
              <RegistroInicialSeguimientoForm
                dni={historia.dni ?? ''}
                value={registroSeguimiento}
                onChange={(patch) =>
                  setRegistroSeguimiento((prev) => ({
                    ...prev,
                    ...patch,
                    dni: historia.dni?.trim() ?? '',
                  }))
                }
                readOnly
              />
            </section>
            </AnimatedTabPanel>
          )}

          {panelSeguimientoTab === 'resultado' && (
          <AnimatedTabPanel panelKey="resultado" direction={panelDirection} className="space-y-6">
            <SeguimientoResultadosSection
              consultaId={consultaActivaId}
              dni={historia.dni ?? ''}
              codigoHistoria={historia.codigo}
              consultaResumen={registroSeguimiento}
              onGuardado={async () => {
                setIsModoNuevoSeguimiento(false);
                setSeguimientoSuccess('Resultado guardado correctamente.');
                const lista = await listarResultadosSeguimiento({
                  consultaId: consultaActivaId,
                  dni: historia.dni ?? '',
                });
                setSeguimientosBd(
                  lista.map((r) => ({
                    id: r.id,
                    diagnostico: r.diagnostico,
                    observaciones: r.indicaciones,
                    tipo_atencion: r.tipoResultado,
                    area_procedencia: r.servicioDerivado,
                    fecha_hora: r.fechaCreacion,
                  }))
                );
              }}
            />
          </AnimatedTabPanel>
          )}
          </div>

        </div>

        {/* Actions Footer */}
        <div className="px-6 py-5 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-3 rounded-b-2xl">
          <Link href="/dashboard/historias-clinicas" className="px-5 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors shadow-sm">
            Cancelar
          </Link>
          <button
            type="button"
            onClick={handleGenerarNuevoSeguimiento}
            className="px-6 py-2.5 bg-white border border-green-600 text-green-700 rounded-xl text-sm font-semibold hover:bg-green-50 transition-colors shadow-sm"
          >
            Agregar resultado
          </button>
          <p className="text-xs text-gray-500 self-center">
            Use <strong>Guardar resultado</strong> en la pestaña 2.
          </p>
        </div>
      </form>
    </div>
  );
}