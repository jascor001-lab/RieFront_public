'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import {
  type TipoDocumentoItem,
  parseTiposDocumentoApi,
  asegurarPacienteRegistradoEnBackend,
  buildAdmisionPostPayload,
  consultarAdmisionPaciente,
  consultarPacientePorDocumento,
  datosAdmisionParaFormulario,
  extraerFilaAdmisionDeRespuesta,
  idPacienteParaPostAdmision,
  mensajeUsuarioValidacionDocumento,
  numeroDocumentoDesdeFila,
  esCodigoDni,
  etiquetaTipoDocumento,
  calcularEdadDesdeFechaNacimiento,
} from '@/lib/tipoDocumento';
const AddressMapPicker = dynamic(() => import('@/components/pacientes/AddressMapPicker'), {
  ssr: false,
  loading: () => (
    <div className="h-[220px] w-full rounded-xl bg-gray-100 animate-pulse flex items-center justify-center text-sm text-gray-500">
      Cargando mapa…
    </div>
  ),
});
import RegistroInicialSeguimientoForm from '@/components/historia-clinica/RegistroInicialSeguimientoForm';
import SeguimientoResultadosSection from '@/components/historia-clinica/SeguimientoResultadosSection';
import { AnimatedTabPanel, type TabMotionDirection } from '@/components/ui/AnimatedTabPanel';
import { StepTabNav } from '@/components/ui/StepTabNav';
import {
  inicializarFormularioConsultaNueva,
  resolverPacienteIdPorDni,
  guardarRegistroSeguimientoEnBd,
} from '@/lib/registroSeguimientoApi';
import {
  registroSeguimientoVacio,
  type RegistroSeguimientoInput,
} from '@/lib/registroSeguimientoBd';
import { motivoClinicoDesdeNotasCita } from '@/lib/consultaBd';
import { resolverUltimaConsultaId } from '@/lib/resultadoApi';
import { obtenerFechaPeruHoy } from '@/lib/fechaPeru';
import { patchCitaComoAtendidaEnBackend } from '@/lib/citaBd';
import { useCitasStore } from '@/store/useCitasStore';

type TabType = 'seguimientos';
type SeguimientoSubTab = 'registro' | 'evoluciones';

/** Evita duplicar el mismo bloque al fusionar motivo/antecedentes al actualizar por DNI. */
function fusionarTextoCampo(prev: string, next: string, maxLen = 6000): string {
  const p = prev.trim();
  const n = next.trim();
  if (!n) return p;
  if (!p) return n;
  if (p.includes(n) || n.includes(p)) return p.length >= n.length ? p : n;
  const merged = `${p}\n\n---\n${n}`;
  return merged.length > maxLen ? `${merged.slice(0, maxLen)}…` : merged;
}

function construirNombreCompletoSinDuplicados(...parts: Array<string | undefined>): string {
  const tokens = parts
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .flatMap((p) => p.split(/\s+/).filter(Boolean));
  const salida: string[] = [];
  for (const token of tokens) {
    const prev = salida[salida.length - 1];
    if (prev && prev.toLowerCase() === token.toLowerCase()) continue;
    salida.push(token);
  }
  return salida.join(' ').trim();
}

export default function NuevaHistoriaPage() {
  const router = useRouter();
  const { historias, addHistoria, updateHistoria } = useHistoriasStore();
  const [activeTab] = useState<TabType>('seguimientos');
  const dniUrlCargadoRef = useRef(false);
  /** UUID Nest de la cita (desde Citas → Iniciar seguimiento). Completada tras guardar consulta. */
  const citaBackendIdRef = useRef<string | null>(null);
  /** Última consulta guardada en esta sesión (vincula resultados en paso 2). */
  const consultaActivaIdRef = useRef<string | null>(null);
  const [consultaActivaId, setConsultaActivaId] = useState('');
  const updateCitaEnStore = useCitasStore((s) => s.updateCita);
  const [isValidando, setIsValidando] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAdmisionBloqueada, setIsAdmisionBloqueada] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [historiaExistenteId, setHistoriaExistenteId] = useState<number | null>(null);
  const [validacionError, setValidacionError] = useState('');
  /** DNI ya persistido en BD vía POST /admision. Evita duplicar al avanzar entre pestañas. */
  const [admisionGuardadaParaDni, setAdmisionGuardadaParaDni] = useState<string>('');
  const [registroGuardadoParaDni, setRegistroGuardadoParaDni] = useState<string>('');
  /** Notas de la cita (solo referencia visual; no rellena motivo de consulta). */
  const [motivoSugeridoCita, setMotivoSugeridoCita] = useState('');
  const [seguimientoSubTab, setSeguimientoSubTab] = useState<SeguimientoSubTab>('registro');
  const [tabDirection, setTabDirection] = useState<TabMotionDirection>('forward');
  const [subTabDirection, setSubTabDirection] = useState<TabMotionDirection>('forward');
  const subTabSteps: SeguimientoSubTab[] = ['registro', 'evoluciones'];

  const navigateSubTab = (next: SeguimientoSubTab) => {
    const prev = subTabSteps.indexOf(seguimientoSubTab);
    const nxt = subTabSteps.indexOf(next);
    setSubTabDirection(nxt >= prev ? 'forward' : 'back');
    setSeguimientoSubTab(next);
  };
  const [registroSeguimiento, setRegistroSeguimiento] =
    useState<RegistroSeguimientoInput>(registroSeguimientoVacio);
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumentoItem[]>([]);
  const [cargandoTipos, setCargandoTipos] = useState(false);
  const [resumenValidacion, setResumenValidacion] = useState<'encontrado' | 'nuevo' | null>(null);
  /** Fila devuelta por GET paciente/admisión al validar; sirve para enviar `paciente_id` en POST admisión. */
  const [metaPacienteAdmision, setMetaPacienteAdmision] = useState<{
    fila: Record<string, unknown> | null;
    desdePacienteApi: boolean;
  }>({ fila: null, desdePacienteApi: false });
  const [pacienteIdResuelto, setPacienteIdResuelto] = useState('');

  // Calcular el código de la nueva historia
  const autoGeneratedCode = useMemo(() => {
    const dateStr = new Date().getFullYear().toString();
    const nextNumber = historias.length + 1;
    return `HC-${dateStr}-${nextNumber.toString().padStart(4, '0')}`;
  }, [historias.length]);

  // Form State
  const [formData, setFormData] = useState({
    codigo: autoGeneratedCode,
    estado: 'Activa' as 'Activa' | 'En revisión' | 'Cerrada',
    nombrePaciente: '',
    apellidoPaterno: '',
    apellidoMaterno: '',
    tipoDocumento: 'DNI',
    tipoDocumentoId: 1,
    dni: '',
    fechaAdmision: obtenerFechaPeruHoy(),
    fechaNacimiento: '',
    genero: '',
    edad: '',
    telefono: '',
    email: '',
    direccion: '',
    direccionLat: '',
    direccionLng: '',
  });

  const pacienteIdDesdeMeta = useMemo(
    () =>
      idPacienteParaPostAdmision(
        metaPacienteAdmision.fila,
        metaPacienteAdmision.desdePacienteApi
      ) ?? '',
    [metaPacienteAdmision]
  );

  const pacienteIdEfectivo = pacienteIdDesdeMeta || pacienteIdResuelto;

  useEffect(() => {
    if (pacienteIdDesdeMeta) {
      setPacienteIdResuelto(pacienteIdDesdeMeta);
      return;
    }
    const dni = formData.dni.trim();
    if (!dni) {
      setPacienteIdResuelto('');
      return;
    }
    let cancelled = false;
    void resolverPacienteIdPorDni(
      dni,
      formData.tipoDocumentoId,
      formData.tipoDocumento.trim().toUpperCase() || 'DNI'
    ).then((id) => {
      if (!cancelled) setPacienteIdResuelto(id ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [pacienteIdDesdeMeta, formData.dni, formData.tipoDocumentoId, formData.tipoDocumento]);

  useEffect(() => {
    if (!pacienteIdEfectivo && !formData.dni.trim()) return;
    void resolverUltimaConsultaId({
      pacienteId: pacienteIdEfectivo,
      dni: formData.dni.trim(),
    }).then((id) => {
      if (id && !consultaActivaIdRef.current) {
        consultaActivaIdRef.current = id;
        setConsultaActivaId(id);
      }
    });
  }, [pacienteIdEfectivo, formData.dni]);

  useEffect(() => {
    setSaveError('');
  }, [activeTab]);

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
        setFormData((prev) => ({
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'tipoDocumentoId') {
      const id = Number.parseInt(value, 10);
      const tipo = tiposDocumento.find((t) => t.id === id);
      setFormData((prev) => ({
        ...prev,
        tipoDocumentoId: Number.isFinite(id) ? id : prev.tipoDocumentoId,
        tipoDocumento: tipo?.codigo ?? prev.tipoDocumento,
      }));
      return;
    }
    if (name === 'fechaNacimiento') {
      const edadCalc = value ? String(calcularEdadDesdeFechaNacimiento(value)) : '';
      setFormData((prev) => ({
        ...prev,
        fechaNacimiento: value,
        edad: edadCalc,
      }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const selectTipoDocumento = (extraClass = '') => (
    <select
      name="tipoDocumentoId"
      value={formData.tipoDocumentoId}
      onChange={handleChange}
      disabled={cargandoTipos || tiposDocumento.length === 0}
      className={`bg-transparent border-none py-2.5 pl-3 pr-8 text-sm text-gray-700 focus:ring-0 cursor-pointer min-w-[7rem] ${extraClass}`}
    >
      {tiposDocumento.length === 0 ? (
        <option value={formData.tipoDocumentoId}>DNI</option>
      ) : (
        tiposDocumento.map((t) => (
          <option key={t.id} value={t.id}>
            {t.codigo}
          </option>
        ))
      )}
    </select>
  );

  const limpiarRegistroSeguimiento = () => {
    setRegistroSeguimiento(registroSeguimientoVacio());
  };

  /** Nueva consulta en blanco: signos/motivo/medicamentos vacíos; alergias y condición desde el paciente. */
  const inicializarConsultaNueva = async (
    dni: string,
    opts?: { pacienteId?: string }
  ) => {
    const dniTrim = dni.trim();
    let pid = opts?.pacienteId?.trim() || pacienteIdEfectivo;
    if (!pid) {
      pid =
        (await resolverPacienteIdPorDni(
          dniTrim,
          formData.tipoDocumentoId,
          formData.tipoDocumento.trim().toUpperCase() || 'DNI'
        )) ?? '';
    }
    const form = await inicializarFormularioConsultaNueva(pid, dniTrim);
    setRegistroSeguimiento(form);
    setRegistroGuardadoParaDni('');
  };

  const aplicarAdmisionAlFormulario = (
    data: Record<string, unknown>,
    numeroDoc: string
  ) => {
    const camposAdmision = datosAdmisionParaFormulario(data);
    const tipoId = Number(data.tipo_documento_id ?? data.tipoDocumentoId);
    const tipoCodigo = String(data.tipo_documento ?? data.tipoDocumento ?? '').trim().toUpperCase();
    const tipoItem = tiposDocumento.find(
      (t) =>
        (Number.isFinite(tipoId) && tipoId > 0 && t.id === tipoId) ||
        (tipoCodigo && t.codigo === tipoCodigo)
    );
    const codigoTipo = ((tipoItem?.codigo ?? tipoCodigo) || 'DNI').trim().toUpperCase();
    const desdeBd = numeroDocumentoDesdeFila(data).trim();
    const merged = desdeBd || numeroDoc.trim();
    const dniCampo = esCodigoDni(codigoTipo) ? merged.replace(/\D/g, '') : merged;

    setFormData((prev) => ({
      ...prev,
      ...camposAdmision,
      dni: dniCampo || prev.dni.trim(),
      ...(tipoItem
        ? { tipoDocumento: tipoItem.codigo, tipoDocumentoId: tipoItem.id }
        : tipoCodigo
          ? { tipoDocumento: tipoCodigo }
          : {}),
    }));
  };

  const continuarFlujoPacienteEncontrado = async (
    data: Record<string, unknown>,
    dniNormalizado: string
  ) => {
    setMetaPacienteAdmision({ fila: data, desdePacienteApi: true });
    aplicarAdmisionAlFormulario(data, dniNormalizado);

    const tipoIdBd = Number(data.tipo_documento_id ?? data.tipoDocumentoId);
    const tipoRow = tiposDocumento.find((t) => t.id === tipoIdBd);
    const tipoRaw = String(data.tipo_documento ?? data.tipoDocumento ?? '').trim().toUpperCase();
    const codDoc = (tipoRow?.codigo ?? tipoRaw) || 'DNI';
    const numeroBd = numeroDocumentoDesdeFila(data).trim();
    const docClave =
      numeroBd !== '' ? (esCodigoDni(codDoc) ? numeroBd.replace(/\D/g, '') : numeroBd) : dniNormalizado;

    setResumenValidacion('encontrado');
    setAdmisionGuardadaParaDni(docClave);

    const historiaEncontrada = historias.find((h) => h.dni?.trim() === docClave);
    setHistoriaExistenteId(historiaEncontrada?.id ?? null);

    setIsAdmisionBloqueada(true);
    const idPac = idPacienteParaPostAdmision(data, true) ?? '';
    void inicializarConsultaNueva(docClave, { pacienteId: idPac || undefined });
  };

  useEffect(() => {
    if (dniUrlCargadoRef.current || tiposDocumento.length === 0) return;
    if (typeof window === 'undefined') return;
    const q = new URLSearchParams(window.location.search);
    const dniParam = q.get('dni')?.trim();
    if (!dniParam) return;
    dniUrlCargadoRef.current = true;

    const tipoDocQ = (q.get('tipoDoc')?.trim() || 'DNI').toUpperCase();
    const motivoCita = q.get('motivoConsulta')?.trim() ?? '';
    const motivoSugerido = motivoClinicoDesdeNotasCita(motivoCita);
    if (motivoSugerido) setMotivoSugeridoCita(motivoSugerido);
    const citaIdQ = q.get('citaId')?.trim();
    if (citaIdQ) citaBackendIdRef.current = citaIdQ;

    let cancelled = false;
    (async () => {
      const tipoItem =
        tiposDocumento.find((t) => t.codigo === tipoDocQ) ??
        tiposDocumento.find((t) => t.codigo === 'DNI') ??
        tiposDocumento[0];
      const esDni = esCodigoDni(tipoItem?.codigo ?? 'DNI');
      const docNorm = esDni ? dniParam.replace(/\D/g, '') : dniParam;
      const consulta = await consultarPacientePorDocumento(
        tipoItem?.codigo ?? 'DNI',
        docNorm,
        tipoItem?.id ?? formData.tipoDocumentoId
      );
      if (cancelled) return;
      if (!consulta.existe || !consulta.data) {
        setSaveError(
          'No se encontró el paciente en la base. Regístrelo en Pacientes → Agregar nuevo paciente y vuelva desde la cita.'
        );
        return;
      }
      setSaveError('');
      setMetaPacienteAdmision({ fila: consulta.data, desdePacienteApi: true });
      await continuarFlujoPacienteEncontrado(consulta.data, docNorm);
      navigateSubTab('registro');
    })();
    return () => {
      cancelled = true;
    };
  }, [tiposDocumento, historias]);

  const handleValidar = async () => {
    const docInput = document.getElementsByName('dni')[0] as HTMLInputElement;
    if (docInput && !docInput.reportValidity()) return;

    setIsValidando(true);
    setValidacionError('');
    setResumenValidacion(null);
    setAdmisionGuardadaParaDni('');
    setRegistroGuardadoParaDni('');
    setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
    try {
      const codigoDoc = formData.tipoDocumento.trim().toUpperCase() || 'DNI';
      const numeroDoc = formData.dni.trim();
      const dniNormalizado = esCodigoDni(codigoDoc)
        ? numeroDoc.replace(/\D/g, '')
        : numeroDoc;
      limpiarRegistroSeguimiento();

      const consulta = await consultarPacientePorDocumento(
        codigoDoc,
        numeroDoc,
        formData.tipoDocumentoId
      );

      if (!consulta.ok) {
        setValidacionError(mensajeUsuarioValidacionDocumento(consulta.status, consulta.serverMessage));
        return;
      }

      if (!consulta.existe || !consulta.data) {
        setFormData((prev) => ({
          ...prev,
          dni: dniNormalizado || prev.dni,
          nombrePaciente: '',
          apellidoPaterno: '',
          apellidoMaterno: '',
          genero: '',
          fechaNacimiento: '',
          edad: '',
          telefono: '',
          email: '',
          direccion: '',
          direccionLat: '',
          direccionLng: '',
        }));
        limpiarRegistroSeguimiento();
        setHistoriaExistenteId(null);
        setIsAdmisionBloqueada(false);
        setResumenValidacion('nuevo');
        setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
        return;
      }

      setMetaPacienteAdmision({
        fila: consulta.data,
        desdePacienteApi: true,
      });
      await continuarFlujoPacienteEncontrado(consulta.data, dniNormalizado);
    } catch (error) {
      console.error('Error consultando paciente:', error);
      setValidacionError(
        'No se pudo conectar con el servidor. Comprueba que Next esté en marcha y que el backend responda.'
      );
      setHistoriaExistenteId(null);
      setIsAdmisionBloqueada(false);
      setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
    } finally {
      setIsValidando(false);
    }
  };

  const datosPacienteDesdeFormulario = () => ({
    tipoDocumentoId: formData.tipoDocumentoId,
    tipoDocumentoCodigo: formData.tipoDocumento,
    numeroDocumento: formData.dni,
    nombrePaciente: formData.nombrePaciente,
    apellidoPaterno: formData.apellidoPaterno,
    apellidoMaterno: formData.apellidoMaterno,
    genero: formData.genero,
    fechaNacimiento: formData.fechaNacimiento,
    edad: formData.edad,
    telefono: formData.telefono,
    email: formData.email,
    direccion: formData.direccion,
    direccionLat: formData.direccionLat,
    direccionLng: formData.direccionLng,
  });


  const guardarAdmisionEnBd = async (): Promise<{
    pacienteRegistrado: boolean;
    admisionRegistrada: boolean;
    idPaciente: string | null;
  }> => {
    const dniTrim = formData.dni.trim();

    const metaPaciente = await asegurarPacienteRegistradoEnBackend(
      datosPacienteDesdeFormulario(),
      metaPacienteAdmision
    );
    setMetaPacienteAdmision(metaPaciente);

    let idPaciente = idPacienteParaPostAdmision(metaPaciente.fila, metaPaciente.desdePacienteApi);
    if (idPaciente == null && formData.tipoDocumentoId > 0) {
      const reconsulta = await consultarPacientePorDocumento(
        formData.tipoDocumento.trim().toUpperCase() || 'DNI',
        formData.dni.trim(),
        formData.tipoDocumentoId
      );
      if (reconsulta.existe && reconsulta.data) {
        idPaciente = idPacienteParaPostAdmision(reconsulta.data, true);
        if (idPaciente != null) {
          setMetaPacienteAdmision({ fila: reconsulta.data, desdePacienteApi: true });
        }
      }
    }

    const pacienteRegistrado = idPaciente != null;
    if (!pacienteRegistrado) {
      throw new Error(
        'No se obtuvo el ID del paciente. Valide el documento de nuevo.'
      );
    }

    if (isAdmisionBloqueada) {
      return { pacienteRegistrado: true, admisionRegistrada: true, idPaciente };
    }
    if (dniTrim && admisionGuardadaParaDni === dniTrim) {
      return { pacienteRegistrado: true, admisionRegistrada: true, idPaciente };
    }

    const fechaAdmisionFinal = formData.fechaAdmision || obtenerFechaPeruHoy();
    const payload = buildAdmisionPostPayload(idPaciente!, fechaAdmisionFinal);
    const res = await fetch('/api/admision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const resBody = await res.json().catch(() => ({}));

    if (!res.ok && res.status !== 409) {
      const serverMsg =
        typeof (resBody as { message?: unknown })?.message === 'string'
          ? (resBody as { message: string }).message
          : '';
      if (res.status >= 500) {
        return { pacienteRegistrado: true, admisionRegistrada: false, idPaciente };
      }
      throw new Error(
        serverMsg.trim() || `No se pudo guardar la admisión en BD (código ${res.status}).`
      );
    }

    const codigoDoc = formData.tipoDocumento.trim().toUpperCase() || 'DNI';
    const numeroNorm = esCodigoDni(codigoDoc) ? dniTrim.replace(/\D/g, '') : dniTrim;
    let fila = extraerFilaAdmisionDeRespuesta(resBody);
    if (!fila && numeroNorm) {
      const consulta = await consultarAdmisionPaciente(
        codigoDoc,
        numeroNorm,
        formData.tipoDocumentoId
      );
      if (consulta.adm.exists && consulta.adm.data) fila = consulta.adm.data;
    }
    if (fila) {
      aplicarAdmisionAlFormulario(fila, numeroNorm);
      setResumenValidacion('encontrado');
      setIsAdmisionBloqueada(true);
      setMetaPacienteAdmision((prev) => ({
        fila: { ...(prev.fila ?? {}), ...fila },
        desdePacienteApi: prev.desdePacienteApi,
      }));
    }

    if (dniTrim) setAdmisionGuardadaParaDni(dniTrim);
    return { pacienteRegistrado: true, admisionRegistrada: true, idPaciente };
  };

  const getErrorMessage = (err: unknown, fallback: string) => {
    if (err instanceof Error && err.message?.trim()) return err.message;
    if (typeof err === 'string' && err.trim()) return err;
    if (err && typeof err === 'object' && 'message' in err) {
      const maybeMessage = (err as { message?: unknown }).message;
      if (typeof maybeMessage === 'string' && maybeMessage.trim()) return maybeMessage;
    }
    return fallback;
  };

  const marcarCitaCompletadaSiCorresponde = async () => {
    const citaBackendId = citaBackendIdRef.current?.trim();
    if (!citaBackendId) return;
    const resultado = await patchCitaComoAtendidaEnBackend(citaBackendId);
    if (resultado.ok) {
      const citas = useCitasStore.getState().citas;
      const local = citas.find((c) => c.backendId === citaBackendId);
      if (local) updateCitaEnStore(local.id, { estado: 'Completada' });
    }
  };

  const guardarRegistroInicial = async (): Promise<{
    warning?: string | null;
    consultaId?: string;
  } | null> => {
    const dniTrim = formData.dni.trim();
    if (!dniTrim) throw new Error('Valida el documento del paciente.');
    let pacienteId = pacienteIdEfectivo;
    if (!pacienteId) {
      const adm = await guardarAdmisionEnBd();
      pacienteId = adm.idPaciente ?? '';
    }
    if (!pacienteId) {
      pacienteId = (await resolverPacienteIdPorDni(
        dniTrim,
        formData.tipoDocumentoId,
        formData.tipoDocumento.trim().toUpperCase() || 'DNI'
      )) ?? '';
    }
    if (!pacienteId) {
      throw new Error('No se encontró paciente_id. Complete admisión y valide el documento.');
    }

    const resultado = await guardarRegistroSeguimientoEnBd(
      { ...registroSeguimiento, dni: dniTrim },
      { pacienteId, citaId: citaBackendIdRef.current ?? undefined }
    );
    if (resultado.consultaId) {
      consultaActivaIdRef.current = resultado.consultaId;
      setConsultaActivaId(resultado.consultaId);
    }
    setRegistroGuardadoParaDni(dniTrim);
    try {
      await marcarCitaCompletadaSiCorresponde();
    } catch {
      /* la consulta y alergias ya se guardaron */
    }
    return {
      warning: resultado.warning ?? null,
      consultaId: resultado.consultaId,
    };
  };

  const handleIrANuevoSeguimiento = async () => {
    if (isSaving) return;

    const nombreCompleto = construirNombreCompletoSinDuplicados(
      formData.nombrePaciente,
      formData.apellidoPaterno,
      formData.apellidoMaterno
    );
    if (!nombreCompleto || !formData.dni.trim()) {
      setSaveError('Completa los campos obligatorios: paciente y documento de identidad.');
      return;
    }

    setSaveError('');
    setIsSaving(true);

    const motivoText = `[Consulta]\nMotivo: ${registroSeguimiento.motivoConsulta ?? ''}`;
    const antecedentesText = `Género: ${formData.genero}\nMedicamentos: ${registroSeguimiento.medicamentos}\nSignos: Peso ${registroSeguimiento.peso}kg, Talla ${registroSeguimiento.talla}m, Temp ${registroSeguimiento.temperatura}°C, IMC ${registroSeguimiento.imc}`;
    const now = new Date();
    const fechaRegistro = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
    const dniTrim = formData.dni.trim();
    const existentePorDni = historias.find((h) => h.dni?.trim() === dniTrim);
    const codigoFinal = formData.codigo.trim() || existentePorDni?.codigo || autoGeneratedCode;
    const resumenClinico =
      existentePorDni?.resumenClinico?.trim() ||
      `Admisión y consulta de seguimiento. Estado: ${formData.estado}.`;
    const evolucionLinea = `Actualización ${fechaRegistro}: IMC ${registroSeguimiento.imc || '—'}.`;
    const evolucionBd = '';

    try {
      await guardarAdmisionEnBd();
      await guardarRegistroInicial();

      let idDestino = historiaExistenteId;
      if (existentePorDni) {
        updateHistoria(existentePorDni.id, {
          codigo: codigoFinal,
          paciente: nombreCompleto,
          edad: formData.fechaNacimiento
            ? calcularEdadDesdeFechaNacimiento(formData.fechaNacimiento)
            : Math.max(0, Number.parseInt(String(formData.edad).trim(), 10) || 0),
          tipoDocumento: formData.tipoDocumento,
          dni: dniTrim,
          distrito: formData.direccion,
          diagnostico: existentePorDni.diagnostico || 'Pendiente',
          terapeuta: existentePorDni.terapeuta || 'Sin asignar',
          estado: formData.estado,
          ultimaActualizacion: fechaRegistro,
          // Registro inicial sustituye al previo (no concatenar) para que el PDF
          // muestre solo la versión actual y no se duplique.
          motivo: motivoText,
          antecedentes: antecedentesText,
          resumenClinico,
          genero: formData.genero,
          telefono: formData.telefono,
          email: formData.email,
          fechaPrimeraConsulta: existentePorDni.fechaPrimeraConsulta,
          evolucion: fusionarTextoCampo(
            fusionarTextoCampo(existentePorDni.evolucion, evolucionBd),
            evolucionLinea
          ),
        });
        idDestino = existentePorDni.id;
      } else {
        idDestino = addHistoria({
          codigo: codigoFinal,
          paciente: nombreCompleto,
          edad: formData.fechaNacimiento
            ? calcularEdadDesdeFechaNacimiento(formData.fechaNacimiento)
            : Math.max(0, Number.parseInt(String(formData.edad).trim(), 10) || 0),
          tipoDocumento: formData.tipoDocumento,
          dni: dniTrim,
          fechaIngreso: fechaRegistro,
          terapeuta: 'Sin asignar',
          distrito: formData.direccion,
          diagnostico: 'Pendiente',
          estado: formData.estado,
          ultimaActualizacion: fechaRegistro,
          proximaEvaluacion: 'Por definir',
          motivo: motivoText,
          antecedentes: antecedentesText,
          planTerapeutico: 'Pendiente de tratamiento clínico',
          evolucion: fusionarTextoCampo(evolucionBd, 'Consulta de admisión y seguimiento.'),
          resumenClinico,
          genero: formData.genero,
          telefono: formData.telefono,
          email: formData.email,
          fechaPrimeraConsulta: formData.fechaAdmision || undefined,
        });
      }

      if (idDestino != null) {
        setHistoriaExistenteId(idDestino);
        router.push(`/dashboard/historias-clinicas/${idDestino}/seguimiento/nuevo`);
      }
    } catch (err) {
      setSaveError(getErrorMessage(err, 'No se pudo guardar la admisión en BD.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleNextToSeguimientos = async () => {
    if (isSaving) return;
    if (!formData.dni.trim()) {
      setSaveError('Valida el documento antes de continuar.');
      return;
    }
    if (isAdmisionBloqueada) {
      setSaveError('');
      navigateSubTab('registro');
      return;
    }
    const form = document.getElementById('historiaForm') as HTMLFormElement;
    if (!form?.reportValidity()) return;
    setSaveError('');
    setIsSaving(true);
    try {
      const resultado = await guardarAdmisionEnBd();
      if (resultado.pacienteRegistrado && !resultado.admisionRegistrada) {
        setSaveError(
          'El paciente ya está en la tabla paciente, pero falló la admisión (POST /admision). Puede continuar al seguimiento clínico; el paciente no se volverá a crear.'
        );
      } else {
        setSaveError('');
      }
      navigateSubTab('registro');
      await inicializarConsultaNueva(formData.dni.trim());
    } catch (err) {
      setSaveError(getErrorMessage(err, 'No se pudo registrar el paciente en BD.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleGuardarRegistroYVerEvoluciones = async () => {
    if (isSaving) return;
    if (!formData.dni.trim()) {
      setSaveError('Valida el documento del paciente.');
      return;
    }
    setSaveError('');
    setIsSaving(true);
    try {
      const guardado = await guardarRegistroInicial();
      if (guardado?.warning) {
        setSaveError(guardado.warning);
      } else {
        setSaveError('');
      }
      if (guardado?.consultaId) {
        consultaActivaIdRef.current = guardado.consultaId;
        setConsultaActivaId(guardado.consultaId);
      }
      navigateSubTab('evoluciones');
    } catch (err) {
      setSaveError(getErrorMessage(err, 'No se pudo guardar la consulta.'));
    } finally {
      setIsSaving(false);
    }
  };

  const panelClass = 'space-y-6';
  const nombrePacienteResumen = construirNombreCompletoSinDuplicados(
    formData.nombrePaciente,
    formData.apellidoPaterno,
    formData.apellidoMaterno
  );

  return (
    <div className="relative max-w-[1280px] mx-auto pb-12 px-2 md:px-4">
      <div className="relative space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-3xl border border-white/70 bg-white/70 px-5 py-4 shadow-lg shadow-emerald-100/50 backdrop-blur">
        <div>
          <Link href="/dashboard/historias-clinicas" className="inline-flex items-center text-base font-semibold text-green-600 hover:text-green-800 mb-2 transition-colors">
            <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            Volver a Historias Clínicas
          </Link>
          <h1 className="bg-gradient-to-r from-gray-900 via-green-800 to-emerald-600 bg-clip-text text-3xl md:text-4xl font-extrabold text-transparent tracking-tight">
            Seguimiento clínico
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Consulta y resultados clínicos del paciente ya registrado (desde Pacientes o desde una cita).
          </p>
        </div>
      </div>

      {!formData.dni.trim() && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Registre primero al paciente en{' '}
          <Link href="/dashboard/pacientes?nuevo=1" className="font-semibold text-green-700 hover:underline">
            Pacientes → Agregar nuevo paciente
          </Link>
          , cree la cita y pulse <strong>Iniciar seguimiento clínico</strong> en Citas para abrir esta consulta con los datos del paciente.
        </div>
      )}

      {formData.dni.trim() && nombrePacienteResumen && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900">
          <span className="font-semibold">{nombrePacienteResumen}</span>
          <span className="mx-2">·</span>
          {formData.tipoDocumento} {formData.dni}
        </div>
      )}

      <form
        id="historiaForm"
        onSubmit={(e) => e.preventDefault()}
        className="bg-white/95 rounded-3xl border border-green-100 shadow-2xl shadow-emerald-100/60 overflow-hidden backdrop-blur transition-all duration-500 [&_label]:text-[15px] [&_label]:font-semibold [&_input]:text-base [&_input]:py-3 [&_input]:px-3 [&_input]:transition-all [&_input]:duration-200 [&_input:focus]:border-green-500 [&_input:focus]:ring-4 [&_input:focus]:ring-green-100 [&_select]:text-base [&_select]:py-3 [&_select]:px-3 [&_select]:transition-all [&_select]:duration-200 [&_select:focus]:border-green-500 [&_select:focus]:ring-4 [&_select:focus]:ring-green-100 [&_textarea]:text-base [&_textarea]:py-3 [&_textarea]:px-3 [&_textarea]:transition-all [&_textarea]:duration-200 [&_textarea:focus]:border-green-500 [&_textarea:focus]:ring-4 [&_textarea:focus]:ring-green-100"
      >
        <div className="p-7 md:p-10 min-h-[520px] transition-[min-height] duration-500 ease-out">
          <div className="relative overflow-hidden">

          <AnimatedTabPanel panelKey="seguimientos" direction={tabDirection} className={panelClass}>
            <section>
              <div className="border-b pb-2">
                <h3 className="text-2xl font-bold text-gray-800">Seguimiento clínico</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Registre la consulta en el paso 1; en el paso 2 consulte los resultados clínicos vinculados a esa atención.
                </p>
              </div>

              <StepTabNav<SeguimientoSubTab>
                steps={[
                  { id: 'registro', label: '1. Consulta' },
                  { id: 'evoluciones', label: '2. Resultados clínicos' },
                ]}
                active={seguimientoSubTab}
                onChange={navigateSubTab}
              />

              <div className="relative min-h-[360px] overflow-hidden pt-2">
              {seguimientoSubTab === 'registro' && (
                <AnimatedTabPanel panelKey="registro" direction={subTabDirection} className="space-y-6">
                  <RegistroInicialSeguimientoForm
                    dni={formData.dni}
                    pacienteId={pacienteIdEfectivo}
                    value={registroSeguimiento}
                    motivoSugeridoCita={motivoSugeridoCita}
                    onChange={(patch) =>
                      setRegistroSeguimiento((prev) => ({ ...prev, ...patch, dni: formData.dni.trim() }))
                    }
                    readOnly={isValidando}
                  />
                  {saveError && seguimientoSubTab === 'registro' && (
                    <div
                      className={`rounded-xl border px-4 py-3 text-sm whitespace-pre-line ${
                        saveError.includes('consulta se guardó')
                          ? 'border-amber-200 bg-amber-50 text-amber-900'
                          : 'border-red-200 bg-red-50 text-red-700'
                      }`}
                    >
                      {saveError}
                    </div>
                  )}
                  <div className="flex flex-wrap justify-between gap-3 pt-2">
                    <Link
                      href="/dashboard/pacientes"
                      className="text-gray-600 text-sm font-medium transition-colors hover:text-green-700"
                    >
                      Ver ficha en Pacientes
                    </Link>
                    <button
                      type="button"
                      onClick={handleGuardarRegistroYVerEvoluciones}
                      disabled={isSaving || !formData.dni.trim()}
                      className="bg-green-600 text-white px-7 py-3 rounded-xl text-base font-semibold disabled:opacity-60"
                    >
                      {isSaving ? 'Guardando...' : 'Guardar y ver resultados'}
                    </button>
                  </div>
                </AnimatedTabPanel>
              )}

              {seguimientoSubTab === 'evoluciones' && (
                <AnimatedTabPanel panelKey="evoluciones" direction={subTabDirection} className="space-y-4">
                  <SeguimientoResultadosSection
                    consultaId={consultaActivaId}
                    pacienteId={pacienteIdEfectivo}
                    dni={formData.dni.trim()}
                    codigoHistoria={formData.codigo}
                    consultaResumen={registroSeguimiento}
                    motivoSugeridoCita={motivoSugeridoCita}
                    onVolver={() => navigateSubTab('registro')}
                  />
                  <div className="flex flex-wrap justify-end gap-3 pt-4 border-t">
                    <button
                      type="button"
                      onClick={handleIrANuevoSeguimiento}
                      disabled={isSaving}
                      className="px-6 py-2.5 bg-white border border-green-600 text-green-700 rounded-xl text-sm font-semibold hover:bg-green-50 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Nuevo seguimiento (formulario)
                    </button>
                  </div>
                </AnimatedTabPanel>
              )}
              </div>
            </section>
            </AnimatedTabPanel>
          </div>
        </div>
      </form>
      </div>
    </div>
  );
}
