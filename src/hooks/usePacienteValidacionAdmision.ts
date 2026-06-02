'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type TipoDocumentoItem,
  parseTiposDocumentoApi,
  asegurarPacienteRegistradoEnBackend,
  consultarPacientePorDocumento,
  extraerMensajeErrorJson,
  postAdmisionAlBackend,
  datosAdmisionParaFormulario,
  extraerFilaAdmisionDeRespuesta,
  idPacienteParaPostAdmision,
  mensajeUsuarioValidacionDocumento,
  numeroDocumentoDesdeFila,
  esCodigoDni,
  calcularEdadDesdeFechaNacimiento,
  consultarAdmisionPaciente,
} from '@/lib/tipoDocumento';
import { normalizarFechaIso, obtenerFechaPeruHoy } from '@/lib/fechaPeru';
import { guardarContactoApoderado, obtenerApoderadoPorDocumento } from '@/lib/contactoApi';
import type { ApoderadoContactoMeta } from '@/components/ui/ApoderadoCombobox';

export type PacienteAdmisionFormState = {
  nombrePaciente: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  tipoDocumento: string;
  tipoDocumentoId: number;
  dni: string;
  fechaAdmision: string;
  fechaNacimiento: string;
  genero: string;
  edad: string;
  telefono: string;
  email: string;
  direccion: string;
  direccionLat: string;
  direccionLng: string;
  apoderadoNombre: string;
  apoderadoParentesco: string;
  celularEmergencia: string;
};

export type PacienteAdmisionCompletado = PacienteAdmisionFormState & {
  resumenValidacion: 'encontrado' | 'nuevo';
  isAdmisionBloqueada: boolean;
  metaPacienteAdmision: {
    fila: Record<string, unknown> | null;
    desdePacienteApi: boolean;
  };
};

export type TabValidacionAdmision = 'validacion' | 'admision';

const formInicial = (): PacienteAdmisionFormState => ({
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

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message?.trim()) return err.message;
  if (typeof err === 'string' && err.trim()) return err;
  return fallback;
}

export function usePacienteValidacionAdmision() {
  const [activeTab, setActiveTab] = useState<TabValidacionAdmision>('validacion');
  const [formData, setFormData] = useState<PacienteAdmisionFormState>(formInicial);
  const [isValidando, setIsValidando] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAdmisionBloqueada, setIsAdmisionBloqueada] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [validacionError, setValidacionError] = useState('');
  const [resumenValidacion, setResumenValidacion] = useState<'encontrado' | 'nuevo' | null>(null);
  const [admisionGuardadaParaDni, setAdmisionGuardadaParaDni] = useState('');
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumentoItem[]>([]);
  const [cargandoTipos, setCargandoTipos] = useState(false);
  const [metaPacienteAdmision, setMetaPacienteAdmision] = useState<{
    fila: Record<string, unknown> | null;
    desdePacienteApi: boolean;
  }>({ fila: null, desdePacienteApi: false });
  const apoderadoContactoRef = useRef<ApoderadoContactoMeta>({});

  const resetFormulario = useCallback(() => {
    setFormData(formInicial());
    setActiveTab('validacion');
    setIsValidando(false);
    setIsSaving(false);
    setIsAdmisionBloqueada(false);
    setSaveError('');
    setValidacionError('');
    setResumenValidacion(null);
    setAdmisionGuardadaParaDni('');
    setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
  }, []);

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
        /* DNI por defecto */
      } finally {
        if (!cancelled) setCargandoTipos(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const aplicarAdmisionAlFormulario = useCallback(
    (data: Record<string, unknown>, numeroDoc: string) => {
      const camposAdmision = datosAdmisionParaFormulario(data);
      const tipoId = Number(data.tipo_documento_id ?? data.tipoDocumentoId);
      const tipoCodigo = String(data.tipo_documento ?? data.tipoDocumento ?? '')
        .trim()
        .toUpperCase();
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
    },
    [tiposDocumento]
  );

  const continuarFlujoPacienteEncontrado = useCallback(
    async (data: Record<string, unknown>, dniNormalizado: string) => {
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
      const tipoRaw = String(data.tipo_documento ?? data.tipoDocumento ?? '')
        .trim()
        .toUpperCase();
      const codDoc = (tipoRow?.codigo ?? tipoRaw) || 'DNI';
      const numeroBd = numeroDocumentoDesdeFila(data).trim();
      const docClave =
        numeroBd !== '' ? (esCodigoDni(codDoc) ? numeroBd.replace(/\D/g, '') : numeroBd) : dniNormalizado;

      setResumenValidacion('encontrado');
      setAdmisionGuardadaParaDni(docClave);
      setIsAdmisionBloqueada(true);
      setActiveTab('admision');
    },
    [aplicarAdmisionAlFormulario, tiposDocumento]
  );

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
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
    if (name === 'fechaNacimiento' || name === 'fechaAdmision') {
      const iso = normalizarFechaIso(value);
      if (name === 'fechaNacimiento') {
        const edadCalc = iso ? String(calcularEdadDesdeFechaNacimiento(iso)) : '';
        setFormData((prev) => ({
          ...prev,
          fechaNacimiento: iso,
          edad: edadCalc,
        }));
        return;
      }
      setFormData((prev) => ({ ...prev, fechaAdmision: iso }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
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

    if (idPaciente == null) {
      throw new Error('No se obtuvo el ID del paciente. Valide el documento de nuevo.');
    }

    if (isAdmisionBloqueada) {
      return { pacienteRegistrado: true, admisionRegistrada: true, idPaciente };
    }
    if (dniTrim && admisionGuardadaParaDni === dniTrim) {
      return { pacienteRegistrado: true, admisionRegistrada: true, idPaciente };
    }

    const fechaAdmisionFinal = formData.fechaAdmision || obtenerFechaPeruHoy();
    const postAdm = await postAdmisionAlBackend(idPaciente, fechaAdmisionFinal);

    if (!postAdm.ok) {
      const serverMsg = extraerMensajeErrorJson(postAdm.json);
      if (postAdm.status >= 500) {
        return { pacienteRegistrado: true, admisionRegistrada: false, idPaciente };
      }
      throw new Error(
        (serverMsg ?? '').trim() || `No se pudo guardar la admisión en BD (código ${postAdm.status}).`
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

  const handleValidar = async () => {
    const docInput = document.getElementsByName('dni')[0] as HTMLInputElement | undefined;
    if (docInput && !docInput.reportValidity()) return;

    setIsValidando(true);
    setValidacionError('');
    setResumenValidacion(null);
    setAdmisionGuardadaParaDni('');
    setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
    try {
      const codigoDoc = formData.tipoDocumento.trim().toUpperCase() || 'DNI';
      const numeroDoc = formData.dni.trim();
      const dniNormalizado = esCodigoDni(codigoDoc) ? numeroDoc.replace(/\D/g, '') : numeroDoc;

      const consulta = await consultarPacientePorDocumento(
        codigoDoc,
        numeroDoc,
        formData.tipoDocumentoId
      );

      if (!consulta.ok) {
        setValidacionError(
          mensajeUsuarioValidacionDocumento(consulta.status, consulta.serverMessage)
        );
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
          apoderadoNombre: '',
          apoderadoParentesco: '',
          celularEmergencia: '',
        }));
        setIsAdmisionBloqueada(false);
        setResumenValidacion('nuevo');
        setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
        setActiveTab('admision');
        return;
      }

      setMetaPacienteAdmision({
        fila: consulta.data,
        desdePacienteApi: true,
      });
      await continuarFlujoPacienteEncontrado(consulta.data, dniNormalizado);
    } catch {
      setValidacionError(
        'No hay conexión con la base de datos en este momento. Intente nuevamente.'
      );
      setIsAdmisionBloqueada(false);
      setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
    } finally {
      setIsValidando(false);
    }
  };

  const guardarApoderadoSiCompleto = async (): Promise<string | null> => {
    const nombre = formData.apoderadoNombre.trim();
    const vinculo = formData.apoderadoParentesco.trim();
    const celular = formData.celularEmergencia.trim();
    if (!nombre || !vinculo) {
      return 'Indique el nombre y parentesco del apoderado.';
    }
    if (!celular.replace(/\D/g, '') || celular.replace(/\D/g, '').length < 9) {
      return 'Indique un celular de emergencia válido (mín. 9 dígitos).';
    }
    const contacto = await guardarContactoApoderado({
      nombreCompleto: nombre,
      vinculo,
      celularEmergencia: celular,
      tipoDocumentoId:
        apoderadoContactoRef.current.tipoDocumentoId ?? formData.tipoDocumentoId,
      nroDoc: apoderadoContactoRef.current.nroDoc ?? formData.dni,
      contactoId: apoderadoContactoRef.current.contactoId,
    });
    if (!contacto.ok && contacto.message) return contacto.message;
    if (contacto.contactoId) {
      apoderadoContactoRef.current = {
        ...apoderadoContactoRef.current,
        contactoId: contacto.contactoId,
      };
    }
    return null;
  };

  const finalizarAdmision = async (): Promise<PacienteAdmisionCompletado | null> => {
    if (!formData.dni.trim()) {
      setSaveError('Valida el documento antes de continuar.');
      return null;
    }
    if (isAdmisionBloqueada && resumenValidacion === 'encontrado') {
      const errApo = await guardarApoderadoSiCompleto();
      if (errApo) {
        setSaveError(errApo);
        return null;
      }
      return {
        ...formData,
        resumenValidacion: 'encontrado',
        isAdmisionBloqueada: true,
        metaPacienteAdmision,
      };
    }
    const form = document.getElementById('pacienteAdmisionForm') as HTMLFormElement | null;
    if (form && !form.reportValidity()) return null;

    setSaveError('');
    setIsSaving(true);
    try {
      const resultado = await guardarAdmisionEnBd();
      if (resultado.pacienteRegistrado && !resultado.admisionRegistrada) {
        setSaveError(
          'El paciente ya está registrado, pero falló la admisión. Revise el servidor e intente de nuevo.'
        );
        return null;
      }
      const errApo = await guardarApoderadoSiCompleto();
      if (errApo) {
        setSaveError(errApo);
        return null;
      }
      return {
        ...formData,
        resumenValidacion: resumenValidacion ?? 'nuevo',
        isAdmisionBloqueada,
        metaPacienteAdmision,
      };
    } catch (err) {
      setSaveError(getErrorMessage(err, 'No se pudo registrar el paciente en BD.'));
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const navigateToTab = (tab: TabValidacionAdmision) => {
    setSaveError('');
    setActiveTab(tab);
  };

  return {
    activeTab,
    navigateToTab,
    formData,
    setFormData,
    handleChange,
    isValidando,
    isSaving,
    isAdmisionBloqueada,
    saveError,
    validacionError,
    resumenValidacion,
    tiposDocumento,
    cargandoTipos,
    handleValidar,
    finalizarAdmision,
    resetFormulario,
    setApoderadoContactoMeta: (meta: ApoderadoContactoMeta) => {
      apoderadoContactoRef.current = meta;
    },
    patchApoderado: (patch: Partial<Pick<PacienteAdmisionFormState, 'apoderadoNombre' | 'apoderadoParentesco' | 'celularEmergencia'>>) => {
      setFormData((prev) => ({ ...prev, ...patch }));
    },
  };
}
