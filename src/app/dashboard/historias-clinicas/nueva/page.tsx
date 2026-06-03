'use client';

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useHistoriasStore, type HistoriaClinica } from '@/store/useHistoriasStore';
import {
  type TipoDocumentoItem,
  parseTiposDocumentoApi,
  asegurarPacienteRegistradoEnBackend,
  consultarAdmisionPaciente,
  consultarPacientePorDocumento,
  datosAdmisionParaFormulario,
  extraerFilaAdmisionDeRespuesta,
  extraerMensajeErrorJson,
  postAdmisionAlBackend,
  idPacienteParaPostAdmision,
  numeroDocumentoDesdeFila,
  esCodigoDni,
  calcularEdadDesdeFechaNacimiento,
} from '@/lib/tipoDocumento';
import { ExpedienteWizard } from '@/components/historia-clinica/ExpedienteWizard';
import {
  ModuloGuardadoNotificaciones,
  type ModuloNotificacionItem,
} from '@/components/historia-clinica/ModuloGuardadoNotificaciones';
import type { ApoderadoContactoMeta } from '@/components/ui/ApoderadoCombobox';
import { guardarContactoApoderado, obtenerApoderadoPorDocumento } from '@/lib/contactoApi';
import { guardarExpedienteDocumentacionSesion } from '@/lib/expedienteDocumentacionSesion';
import { EXPEDIENTE_DESCRIPCION } from '@/lib/terminologiaMoliRie';
import {
  expedienteTerapeuticoVacio,
  historiaParchesDesdeExpediente,
  parseExpedienteJson,
  serializarExpedienteJson,
  type ExpedienteTerapeutico,
  type ModuloExpedienteKey,
} from '@/lib/expedienteTerapeutico';
import {
  distritoParaExpediente,
  type UbicacionPaciente,
} from '@/lib/ubicacionPaciente';
import type { ResumenAdmisionPaciente } from '@/lib/resumenAdmisionPaciente';
import { consultaMinimaDesdeExpediente, type ResultadoGuardarModulo } from '@/lib/expedienteWizard';
import { guardarSeccionesEvaluacionEnBd } from '@/lib/expedienteModulosApi';
import { AnimatedTabPanel, type TabMotionDirection } from '@/components/ui/AnimatedTabPanel';
import {
  inicializarFormularioConsultaNueva,
  resolverPacienteIdPorDni,
  guardarRegistroSeguimientoEnBd,
} from '@/lib/consultaApi';
import {
  evaluacionSeguimientoVacio,
  type EvaluacionSeguimientoInput,
} from '@/lib/consultaBd';
import { resolverUltimaConsultaId } from '@/lib/resultadoApi';
import { obtenerFechaPeruHoy } from '@/lib/fechaPeru';
import { richTextToPlain } from '@/lib/richText';
import { patchCitaComoAtendidaEnBackend } from '@/lib/citaBd';
import { useCitasStore } from '@/store/useCitasStore';

type TabType = 'seguimientos';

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
  const { historias, updateHistoria, addHistoria } = useHistoriasStore();
  const [notificacionesModulo, setNotificacionesModulo] = useState<ModuloNotificacionItem[]>([]);
  const [activeTab] = useState<TabType>('seguimientos');
  const dniUrlCargadoRef = useRef(false);
  /** UUID Nest de la cita (desde Citas → Iniciar seguimiento). Atendida tras consulta + resultados. */
  const citaBackendIdRef = useRef<string | null>(null);
  /** Última consulta guardada en esta sesión (vincula resultados en paso 2). */
  const consultaActivaIdRef = useRef<string | null>(null);
  const apoderadoContactoRef = useRef<ApoderadoContactoMeta>({});
  const [consultaActivaId, setConsultaActivaId] = useState('');
  const updateCitaEnStore = useCitasStore((s) => s.updateCita);
  const [isSaving, setIsSaving] = useState(false);
  const [isAdmisionBloqueada, setIsAdmisionBloqueada] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [historiaExistenteId, setHistoriaExistenteId] = useState<number | null>(null);
  /** DNI ya persistido en BD vía POST /admision. Evita duplicar al avanzar entre pestañas. */
  const [admisionGuardadaParaDni, setAdmisionGuardadaParaDni] = useState<string>('');
  const tabDirection: TabMotionDirection = 'forward';
  const [expediente, setExpediente] = useState<ExpedienteTerapeutico>(expedienteTerapeuticoVacio);
  const [cieCodigo, setCieCodigo] = useState('');
  const [cieNombre, setCieNombre] = useState('');
  const [, setRegistroSeguimiento] = useState<EvaluacionSeguimientoInput>(
    evaluacionSeguimientoVacio
  );
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumentoItem[]>([]);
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
    apoderadoNombre: '',
    apoderadoParentesco: '',
    celularEmergencia: '',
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
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Nueva consulta en blanco: signos/motivo vacíos; condición desde expediente; alergias se eligen en consulta. */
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
    const apoderado = await obtenerApoderadoPorDocumento(dniNormalizado);
    if (apoderado) {
      setFormData((prev) => ({
        ...prev,
        apoderadoNombre: prev.apoderadoNombre.trim() || apoderado.nombre,
        apoderadoParentesco:
          prev.apoderadoParentesco.trim() || apoderado.vinculo || apoderado.parentesco || '',
        celularEmergencia: prev.celularEmergencia.trim() || apoderado.celular || '',
      }));
      apoderadoContactoRef.current = {
        ...apoderadoContactoRef.current,
        ...(apoderado.contactoId ? { contactoId: apoderado.contactoId } : {}),
        ...(apoderado.tipoDocumentoId ? { tipoDocumentoId: apoderado.tipoDocumentoId } : {}),
        ...(apoderado.nroDoc ? { nroDoc: apoderado.nroDoc } : {}),
      };
    }

    const tipoIdBd = Number(data.tipo_documento_id ?? data.tipoDocumentoId);
    const tipoRow = tiposDocumento.find((t) => t.id === tipoIdBd);
    const tipoRaw = String(data.tipo_documento ?? data.tipoDocumento ?? '').trim().toUpperCase();
    const codDoc = (tipoRow?.codigo ?? tipoRaw) || 'DNI';
    const numeroBd = numeroDocumentoDesdeFila(data).trim();
    const docClave =
      numeroBd !== '' ? (esCodigoDni(codDoc) ? numeroBd.replace(/\D/g, '') : numeroBd) : dniNormalizado;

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
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- carga única desde ?dni= en URL
  }, [tiposDocumento, historias]);

  useEffect(() => {
    if (historiaExistenteId == null) return;
    const h = historias.find((x) => x.id === historiaExistenteId);
    if (h?.expedienteJson?.trim()) {
      const exp = parseExpedienteJson(h.expedienteJson);
      setExpediente(exp);
      if (exp.diagnostico.codigoCieDsm) setCieCodigo(exp.diagnostico.codigoCieDsm);
    }
  }, [historiaExistenteId, historias]);

  const ubicacionNino: UbicacionPaciente = useMemo(
    () => ({
      direccion: formData.direccion,
      lat: formData.direccionLat,
      lng: formData.direccionLng,
    }),
    [formData.direccion, formData.direccionLat, formData.direccionLng]
  );

  useEffect(() => {
    const distrito = distritoParaExpediente(ubicacionNino);
    setExpediente((prev) => {
      const nextDg = {
        ...prev.datosGenerales,
        ...(distrito ? { distrito } : {}),
        apoderadoNombre: formData.apoderadoNombre,
        apoderadoParentesco: formData.apoderadoParentesco,
        celularEmergencia: formData.celularEmergencia,
      };
      if (
        prev.datosGenerales.distrito === nextDg.distrito &&
        prev.datosGenerales.apoderadoNombre === nextDg.apoderadoNombre &&
        prev.datosGenerales.apoderadoParentesco === nextDg.apoderadoParentesco &&
        prev.datosGenerales.celularEmergencia === nextDg.celularEmergencia
      ) {
        return prev;
      }
      return { ...prev, datosGenerales: nextDg };
    });
  }, [
    ubicacionNino,
    formData.apoderadoNombre,
    formData.apoderadoParentesco,
    formData.celularEmergencia,
  ]);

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
    const postAdm = await postAdmisionAlBackend(idPaciente!, fechaAdmisionFinal);

    if (!postAdm.ok) {
      const serverMsg = extraerMensajeErrorJson(postAdm.json);
      if (postAdm.status >= 500) {
        return { pacienteRegistrado: true, admisionRegistrada: false, idPaciente };
      }
      throw new Error(
        serverMsg?.trim() || `No se pudo guardar la admisión en BD (código ${postAdm.status}).`
      );
    }

    const resBody = postAdm.json;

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

  const marcarCitaAtendidaSiCorresponde = async () => {
    const citaBackendId = citaBackendIdRef.current?.trim();
    if (!citaBackendId) return;
    const resultado = await patchCitaComoAtendidaEnBackend(citaBackendId);
    if (resultado.ok) {
      const citas = useCitasStore.getState().citas;
      const local = citas.find((c) => c.backendId === citaBackendId);
      if (local) updateCitaEnStore(local.id, { estado: 'Atendida' });
    }
  };

  const guardarConsultaExpediente = async (
    formConsulta: EvaluacionSeguimientoInput
  ): Promise<{ warning?: string | null; consultaId?: string }> => {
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
      { ...formConsulta, dni: dniTrim },
      {
        pacienteId,
        citaId: citaBackendIdRef.current ?? undefined,
      }
    );
    if (resultado.consultaId) {
      consultaActivaIdRef.current = resultado.consultaId;
      setConsultaActivaId(resultado.consultaId);
    }
    return {
      warning: resultado.warning ?? null,
      consultaId: resultado.consultaId,
    };
  };

  const persistirExpedienteEnHistoria = (): number | null => {
    const parches = historiaParchesDesdeExpediente(expediente);
    const hoy = obtenerFechaPeruHoy();
    const dniTrim = formData.dni.trim();
    const existente = historias.find((h) => h.dni?.trim() === dniTrim);

    if (existente) {
      updateHistoria(existente.id, { ...parches, ultimaActualizacion: hoy });
      setHistoriaExistenteId(existente.id);
      return existente.id;
    }

    if (historiaExistenteId != null) {
      updateHistoria(historiaExistenteId, { ...parches, ultimaActualizacion: hoy });
      return historiaExistenteId;
    }

    const pacienteNombre = construirNombreCompletoSinDuplicados(
      formData.nombrePaciente,
      formData.apellidoPaterno,
      formData.apellidoMaterno
    );
    if (!dniTrim || !pacienteNombre) return null;

    const edadNum = formData.fechaNacimiento
      ? calcularEdadDesdeFechaNacimiento(formData.fechaNacimiento)
      : Math.max(0, Number.parseInt(String(formData.edad).trim(), 10) || 0);

    const nuevoId = addHistoria({
      codigo: formData.codigo || autoGeneratedCode,
      paciente: pacienteNombre,
      edad: edadNum,
      tipoDocumento: formData.tipoDocumento,
      dni: dniTrim,
      fechaIngreso: formData.fechaAdmision || hoy,
      terapeuta: expediente.planIntervencion.terapeutaNombre.trim(),
      distrito:
        expediente.datosGenerales.distrito.trim() || formData.direccion.trim() || '—',
      diagnostico:
        richTextToPlain(expediente.diagnostico.principal) || cieNombre || '—',
      estado: formData.estado,
      ultimaActualizacion: hoy,
      proximaEvaluacion: '',
      motivo: expediente.motivoConsulta.descripcion.trim() || '—',
      antecedentes: '—',
      planTerapeutico: expediente.planIntervencion.objetivos.trim() || '—',
      evolucion: '—',
      genero: formData.genero,
      telefono: formData.telefono,
      email: formData.email,
      expedienteJson: serializarExpedienteJson(expediente),
      ...parches,
    });
    setHistoriaExistenteId(nuevoId);
    return nuevoId;
  };

  const sincronizarSesionExpediente = (consultaId?: string) => {
    guardarExpedienteDocumentacionSesion({
      dni: formData.dni.trim(),
      tipoDocumento: formData.tipoDocumento,
      tipoDocumentoId: formData.tipoDocumentoId,
      consultaId: consultaId ?? consultaActivaIdRef.current ?? consultaActivaId,
      expediente,
      cieCodigo,
      cieNombre,
      origen: 'nueva',
    });
  };

  const pushNotificacionModulo = useCallback(
    (titulo: string, mensaje: string, tipo: 'ok' | 'error') => {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `mod-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setNotificacionesModulo((prev) => [...prev, { id, titulo, mensaje, tipo }]);
      window.setTimeout(() => {
        setNotificacionesModulo((prev) => prev.filter((n) => n.id !== id));
      }, 6000);
    },
    []
  );

  const quitarNotificacionModulo = useCallback((id: string) => {
    setNotificacionesModulo((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const guardarModuloExpediente = async (
    modulo: ModuloExpedienteKey,
    info: { num: number; label: string }
  ): Promise<ResultadoGuardarModulo> => {
    const titulo = `Módulo ${info.num}: ${info.label}`;
    if (!formData.dni.trim()) {
      return { ok: false, error: 'Valide el documento del paciente antes de guardar.' };
    }

    try {
      let aviso: string | undefined;

      if (modulo === 'datosGenerales') {
        await guardarAdmisionEnBd();
        if (formData.apoderadoNombre.trim() && formData.apoderadoParentesco.trim()) {
          const contacto = await guardarContactoApoderado({
            nombreCompleto: formData.apoderadoNombre.trim(),
            vinculo: formData.apoderadoParentesco,
            celularEmergencia: formData.celularEmergencia,
            tipoDocumentoId:
              apoderadoContactoRef.current.tipoDocumentoId ?? formData.tipoDocumentoId,
            nroDoc: apoderadoContactoRef.current.nroDoc ?? formData.dni,
            contactoId: apoderadoContactoRef.current.contactoId,
          });
          if (!contacto.ok && contacto.message) {
            return { ok: false, error: contacto.message };
          }
        }
      }

      if (modulo === 'evaluacionIntegral' || modulo === 'diagnostico') {
        const formConsulta: EvaluacionSeguimientoInput = {
          ...evaluacionSeguimientoVacio(),
          ...consultaMinimaDesdeExpediente(expediente, cieCodigo, cieNombre, formData.dni),
        };
        const guardado = await guardarConsultaExpediente(formConsulta);
        if (guardado.warning) aviso = guardado.warning;
        if (guardado.consultaId) {
          consultaActivaIdRef.current = guardado.consultaId;
          setConsultaActivaId(guardado.consultaId);
        }
      }

      persistirExpedienteEnHistoria();
      sincronizarSesionExpediente(consultaActivaIdRef.current ?? undefined);

      if (modulo === 'evaluacionIntegral') {
        const consultaId = consultaActivaIdRef.current ?? consultaActivaId;
        const secciones = await guardarSeccionesEvaluacionEnBd(expediente, consultaId);
        if (!secciones.ok) {
          return { ok: false, error: secciones.error };
        }
        if (secciones.guardados.length > 0) {
          for (const nombre of secciones.guardados) {
            pushNotificacionModulo(
              nombre,
              'Sección guardada en el servidor.',
              'ok'
            );
          }
        }
        pushNotificacionModulo(
          titulo,
          secciones.guardados.length > 0
            ? `Consulta y ${secciones.guardados.length} sección(es) en BD.${
                secciones.omitidos.length
                  ? ` Pendientes (sin datos): ${secciones.omitidos.join(', ')}.`
                  : ''
              }`
            : aviso
              ? `Consulta guardada. ${aviso}`
              : 'Consulta guardada. Complete las secciones con datos para enviarlas a BD.',
          'ok'
        );
        return { ok: true, aviso };
      }

      pushNotificacionModulo(
        titulo,
        aviso ? `Guardado. ${aviso}` : 'Información guardada correctamente.',
        'ok'
      );
      return { ok: true, aviso };
    } catch (err) {
      const msg = getErrorMessage(err, 'No se pudo guardar este módulo.');
      pushNotificacionModulo(titulo, msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const handleCompletarExpediente = async () => {
    if (isSaving || !formData.dni.trim()) return;
    setSaveError('');
    setIsSaving(true);
    try {
      await guardarAdmisionEnBd();
      if (formData.apoderadoNombre.trim() && formData.apoderadoParentesco.trim()) {
        const contacto = await guardarContactoApoderado({
          nombreCompleto: formData.apoderadoNombre.trim(),
          vinculo: formData.apoderadoParentesco,
          celularEmergencia: formData.celularEmergencia,
          tipoDocumentoId:
            apoderadoContactoRef.current.tipoDocumentoId ?? formData.tipoDocumentoId,
          nroDoc: apoderadoContactoRef.current.nroDoc ?? formData.dni,
          contactoId: apoderadoContactoRef.current.contactoId,
        });
        if (!contacto.ok && contacto.message) {
          setSaveError(contacto.message);
          return;
        }
      }
      const formConsulta: EvaluacionSeguimientoInput = {
        ...evaluacionSeguimientoVacio(),
        ...consultaMinimaDesdeExpediente(expediente, cieCodigo, cieNombre, formData.dni),
      };
      setRegistroSeguimiento(formConsulta);
      persistirExpedienteEnHistoria();
      const guardado = await guardarConsultaExpediente(formConsulta);
      const cidConsulta =
        guardado.consultaId ?? consultaActivaIdRef.current ?? consultaActivaId;
      if (cidConsulta) {
        const secciones = await guardarSeccionesEvaluacionEnBd(expediente, cidConsulta);
        if (!secciones.ok && secciones.error) {
          setSaveError(secciones.error);
          return;
        }
      }
      if (guardado?.warning) setSaveError(guardado.warning);
      sincronizarSesionExpediente(guardado.consultaId ?? consultaActivaId);
      const cid = guardado.consultaId ?? consultaActivaId;
      if (cid) {
        consultaActivaIdRef.current = cid;
        setConsultaActivaId(cid);
      }
      await marcarCitaAtendidaSiCorresponde();
      const q = new URLSearchParams({ dni: formData.dni.trim() });
      if (cid) q.set('consultaId', cid);
      router.push(`/dashboard/informes-consentimientos?${q.toString()}`);
    } catch (err) {
      setSaveError(getErrorMessage(err, 'No se pudo guardar el expediente.'));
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

  const resumenAdmision = useMemo((): ResumenAdmisionPaciente => {
    const edadCalc = formData.fechaNacimiento
      ? String(calcularEdadDesdeFechaNacimiento(formData.fechaNacimiento))
      : formData.edad;
    return {
      nombrePaciente: formData.nombrePaciente,
      apellidoPaterno: formData.apellidoPaterno,
      apellidoMaterno: formData.apellidoMaterno,
      tipoDocumento: formData.tipoDocumento,
      dni: formData.dni.trim(),
      genero: formData.genero,
      fechaNacimiento: formData.fechaNacimiento,
      edad: edadCalc,
      telefono: formData.telefono,
      email: formData.email,
      fechaAdmision: formData.fechaAdmision,
      apoderadoNombre: formData.apoderadoNombre,
      apoderadoParentesco: formData.apoderadoParentesco,
      celularEmergencia: formData.celularEmergencia,
    };
  }, [formData]);

  const historiaResumen = useMemo((): HistoriaClinica => {
    const edadNum = formData.fechaNacimiento
      ? calcularEdadDesdeFechaNacimiento(formData.fechaNacimiento)
      : Math.max(0, Number.parseInt(String(formData.edad).trim(), 10) || 0);
    const existente = historias.find((h) => h.dni?.trim() === formData.dni.trim());
    return {
      id: existente?.id ?? 0,
      codigo: formData.codigo || autoGeneratedCode,
      paciente: nombrePacienteResumen || 'Paciente',
      edad: edadNum,
      tipoDocumento: formData.tipoDocumento,
      dni: formData.dni.trim(),
      fechaIngreso: formData.fechaAdmision,
      terapeuta: existente?.terapeuta ?? '',
      distrito: expediente.datosGenerales.distrito.trim() || formData.direccion || existente?.distrito || '',
      diagnostico:
        richTextToPlain(expediente.diagnostico.principal) ||
        cieNombre ||
        existente?.diagnostico ||
        '',
      estado: formData.estado,
      ultimaActualizacion: existente?.ultimaActualizacion ?? '',
      proximaEvaluacion: existente?.proximaEvaluacion ?? '',
      motivo: expediente.motivoConsulta.descripcion || existente?.motivo || '',
      antecedentes: existente?.antecedentes ?? '',
      planTerapeutico: expediente.planIntervencion.objetivos || existente?.planTerapeutico || '',
      evolucion: existente?.evolucion ?? '',
      genero: formData.genero,
      telefono: formData.telefono,
      email: formData.email,
    };
  }, [formData, expediente, historias, nombrePacienteResumen, autoGeneratedCode, cieNombre]);

  return (
    <div className="relative max-w-[1280px] mx-auto pb-12 px-2 md:px-4">
      <ModuloGuardadoNotificaciones
        items={notificacionesModulo}
        onDismiss={quitarNotificacionModulo}
      />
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
            Complete los 4 módulos del expediente y continúe a informes y consentimientos.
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
                <h3 className="text-2xl font-bold text-gray-800">Expediente terapéutico</h3>
                <p className="text-sm text-gray-600 mt-1">
                  {EXPEDIENTE_DESCRIPCION} Al finalizar, guarde el expediente para ir a informes y
                  consentimientos.
                </p>
              </div>

              {saveError ? (
                <div
                  className={`rounded-xl border px-4 py-3 text-sm whitespace-pre-line ${
                    saveError.includes('consulta se guardó') || saveError.includes('guardó en /consulta')
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {saveError}
                </div>
              ) : null}

              <div className="relative min-h-[360px] overflow-hidden pt-2 space-y-4">
                <ExpedienteWizard
                  value={expediente}
                  onChange={setExpediente}
                  cieCodigo={cieCodigo}
                  cieNombre={cieNombre}
                  onCieChange={(codigo, nombre) => {
                    setCieCodigo(codigo);
                    setCieNombre(nombre);
                  }}
                  historiaResumen={historiaResumen}
                  ubicacionNino={ubicacionNino}
                  resumenAdmision={resumenAdmision}
                  onGuardarModulo={guardarModuloExpediente}
                  onCompletar={handleCompletarExpediente}
                  disabled={!formData.dni.trim()}
                  isSaving={isSaving}
                />
                <div className="flex justify-start pt-1">
                  <Link
                    href="/dashboard/pacientes"
                    className="text-gray-600 text-sm font-medium transition-colors hover:text-green-700"
                  >
                    Ver ficha en Pacientes
                  </Link>
                </div>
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
