'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useCitasStore } from '@/store/useCitasStore';
import { getBackendOrigin, getBackendEvolucionBase, getBackendTriajeBase } from '@/lib/backendOrigin';
import {
  type TipoDocumentoItem,
  parseTiposDocumentoApi,
  consultarAdmisionPaciente,
  datosAdmisionParaFormulario,
  extraerFilaAdmisionDeRespuesta,
  idPacienteParaPostAdmision,
  mensajeUsuarioValidacionDocumento,
  numeroDocumentoDesdeFila,
  esCodigoDni,
  etiquetaTipoDocumento,
} from '@/lib/tipoDocumento';
import { fechaHoyPeruStr, type Cita } from '@/data/citasMock';
import AddressMapPicker from '@/components/pacientes/AddressMapPicker';
import {
  type EvolucionApiItem,
  parsearListaEvolucionApi,
  filtrarEvolucionesPersistidasEnBd,
  fusionarEvolucionesApiYExtras,
  seguimientoStoreRowToEvolucionApi,
  inferAnioCodigoEvolucionDesdeItems,
  etiquetasEvolucionConsecutivas,
  normalizarCodigoEvolucion,
} from '@/lib/evolucionBd';

type TabType = 'validacion' | 'admision' | 'triaje' | 'clinicos' | 'seguimientos';

/** Evita duplicar el mismo bloque al fusionar motivo/antecedentes al actualizar por DNI. */
/** Solo mostrar en IV. Seguimientos lo que venga con dato real de la BD. */
function textoSeguimientoBd(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  if (!s || s === '-') return null;
  return s;
}

/** Fecha actual en zona horaria de Lima/Perú en formato YYYY-MM-DD para inputs `type="date"`. */
function obtenerFechaPeruHoy(): string {
  // 'en-CA' devuelve YYYY-MM-DD; el timeZone fija el día sin importar la zona del navegador.
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
}

function isoToDdMmYyyy(isoDate: string): string {
  const [yyyy, mm, dd] = isoDate.split('-');
  if (!yyyy || !mm || !dd) return fechaHoyPeruStr();
  return `${dd}/${mm}/${yyyy}`;
}

function horaActualPeruHHmm(): string {
  const parts = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '08';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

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

function separarApellidosDesdeBackend(
  apellidoPaternoRaw: unknown,
  apellidoMaternoRaw: unknown,
  lastnameRaw: unknown
): { apellidoPaterno: string; apellidoMaterno: string } {
  const apP = String(apellidoPaternoRaw ?? '').trim();
  const apM = String(apellidoMaternoRaw ?? '').trim();
  if (apP || apM) {
    return { apellidoPaterno: apP, apellidoMaterno: apM };
  }

  const lastname = String(lastnameRaw ?? '').trim();
  if (!lastname) return { apellidoPaterno: '', apellidoMaterno: '' };
  const parts = lastname.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { apellidoPaterno: lastname, apellidoMaterno: '' };
  return {
    apellidoPaterno: parts[0],
    apellidoMaterno: parts.slice(1).join(' '),
  };
}

export default function NuevaHistoriaPage() {
  const router = useRouter();
  const { historias, addHistoria, updateHistoria } = useHistoriasStore();
  const citas = useCitasStore((s) => s.citas);
  const addCita = useCitasStore((s) => s.addCita);
  const [activeTab, setActiveTab] = useState<TabType>('validacion');
  const [isValidando, setIsValidando] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAdmisionBloqueada, setIsAdmisionBloqueada] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [seguimientosExistentes, setSeguimientosExistentes] = useState<EvolucionApiItem[]>([]);
  /** Número de evaluaciones distintas (lista ya deduplicada desde la API). */
  const evaluacionesDistintas = seguimientosExistentes.length;
  /** Pestañas EV-AAAA-0001, 0002… en orden cronológico (lista ordenada de más antigua a más nueva). */
  const etiquetasEvTabs = useMemo(() => {
    const y = inferAnioCodigoEvolucionDesdeItems(seguimientosExistentes);
    return etiquetasEvolucionConsecutivas(seguimientosExistentes.length, y);
  }, [seguimientosExistentes]);
  const [seguimientoTabActiva, setSeguimientoTabActiva] = useState(0);
  const [historiaExistenteId, setHistoriaExistenteId] = useState<number | null>(null);
  const [validacionError, setValidacionError] = useState('');
  /** DNI ya persistido en BD vía POST /admision. Evita duplicar al avanzar entre pestañas. */
  const [admisionGuardadaParaDni, setAdmisionGuardadaParaDni] = useState<string>('');
  const [triajeGuardadoParaDni, setTriajeGuardadoParaDni] = useState<string>('');
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumentoItem[]>([]);
  const [cargandoTipos, setCargandoTipos] = useState(false);
  const [resumenValidacion, setResumenValidacion] = useState<'encontrado' | 'nuevo' | null>(null);
  /** Fila devuelta por GET paciente/admisión al validar; sirve para enviar `paciente_id` en POST admisión. */
  const [metaPacienteAdmision, setMetaPacienteAdmision] = useState<{
    fila: Record<string, unknown> | null;
    desdePacienteApi: boolean;
  }>({ fila: null, desdePacienteApi: false });

  const filtrarEvolucionesPorDni = (items: EvolucionApiItem[], dni: string): EvolucionApiItem[] => {
    const objetivo = String(dni ?? '').replace(/\D/g, '');
    if (!objetivo) return [];
    return items.filter((ev) => {
      const dniEv = String(
        ev.dni_paciente ??
          (ev as unknown as Record<string, unknown>).dni ??
          (ev as unknown as Record<string, unknown>).numero_documento ??
          ''
      ).replace(/\D/g, '');
      return !!dniEv && dniEv === objetivo;
    });
  };

  const dedupePorCodigoEvolucion = (items: EvolucionApiItem[]): EvolucionApiItem[] => {
    const byCode = new Map<string, EvolucionApiItem>();
    for (const item of items) {
      const code =
        normalizarCodigoEvolucion(item.id_evolucion) ??
        normalizarCodigoEvolucion(String(item.id ?? '')) ??
        '';
      if (!code) continue;
      const prev = byCode.get(code);
      if (!prev) {
        byCode.set(code, item);
        continue;
      }
      const prevMs = prev.fecha_hora ? new Date(prev.fecha_hora).getTime() : 0;
      const currMs = item.fecha_hora ? new Date(item.fecha_hora).getTime() : 0;
      if (currMs >= prevMs) byCode.set(code, item);
    }
    return Array.from(byCode.values());
  };

  /** Solo cambia al agregar/quitar filas en Zustand para esta historia; evita depender de todo el store. */
  const seguimientosSesionKey = useHistoriasStore((s) => {
    if (historiaExistenteId == null) return '';
    return s.seguimientos
      .filter((x) => x.historiaId === historiaExistenteId)
      .map((x) => x.id)
      .sort()
      .join(',');
  });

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
    // Triaje
    peso: '',
    talla: '',
    temperatura: '',
    imc: '',
    condicionInmunologica: '',
    enfermedadesHereditarias: '',
    medicamentos: '',
    // Datos Clínicos
    diagnostico: '',
    doctorEspecialista: '', // Se mantiene para el registro
    fechaPrimeraConsulta: new Date().toISOString().split('T')[0],
    resumenClinico: '',
  });

  /** Al abrir IV. Seguimiento clínico, refrescar lista desde BD y unir seguimientos guardados en sesión (misma historia). */
  useEffect(() => {
    if (activeTab !== 'seguimientos' || !formData.dni.trim()) return;
    const dni = formData.dni.trim();
    const codigoSnapshot = formData.codigo;
    const hid = historiaExistenteId;
    let cancelled = false;
    (async () => {
      try {
        let evolRes = await fetch(`/api/evolucion-clinica/dni/${encodeURIComponent(dni)}`);
        if (evolRes.status === 502) {
          try {
            evolRes = await fetch(`${getBackendEvolucionBase()}/dni/${encodeURIComponent(dni)}`);
          } catch {
            /* vacío */
          }
        }
        if (!evolRes.ok || cancelled) return;
        const evolJson = await evolRes.json();
        const fromApi = filtrarEvolucionesPorDni(
          filtrarEvolucionesPersistidasEnBd(parsearListaEvolucionApi(evolJson)),
          dni
        );
        const state = useHistoriasStore.getState();
        const h = hid != null ? state.historias.find((x) => x.id === hid) : undefined;
        const codigoHc = (h?.codigo ?? codigoSnapshot).trim() || codigoSnapshot;
        const extras =
          hid != null
            ? state.seguimientos
                .filter((s) => s.historiaId === hid)
                .map((s) => seguimientoStoreRowToEvolucionApi(s, codigoHc, dni))
            : [];
        const merged = dedupePorCodigoEvolucion(fusionarEvolucionesApiYExtras(fromApi, extras));
        const sorted = [...merged].sort((a, b) => {
          const aMs = a.fecha_hora ? new Date(a.fecha_hora).getTime() : 0;
          const bMs = b.fecha_hora ? new Date(b.fecha_hora).getTime() : 0;
          return aMs - bMs;
        });
        if (!cancelled) {
          setSeguimientosExistentes(sorted);
        }
      } catch {
        if (!cancelled) setSeguimientosExistentes([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, formData.dni, formData.codigo, historiaExistenteId, seguimientosSesionKey]);

  /** Solo reacciona al tamaño de la lista; evita bucles con el índice de pestaña. */
  useEffect(() => {
    if (evaluacionesDistintas === 0) {
      setSeguimientoTabActiva((t) => (t !== 0 ? 0 : t));
      return;
    }
    setSeguimientoTabActiva((t) =>
      t >= evaluacionesDistintas ? evaluacionesDistintas - 1 : t,
    );
  }, [evaluacionesDistintas]);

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

  const limpiarCamposTriajeYClinicos = () => {
    setFormData((prev) => ({
      ...prev,
      // Triaje
      peso: '',
      talla: '',
      temperatura: '',
      imc: '',
      condicionInmunologica: '',
      enfermedadesHereditarias: '',
      medicamentos: '',
      // Datos clínicos
      diagnostico: '',
      doctorEspecialista: '',
      fechaPrimeraConsulta: '',
      resumenClinico: '',
    }));
  };
  const normalizarDni = (value: unknown): string => String(value ?? '').replace(/\D/g, '').trim();

  const getDniFromTriajeItem = (item: Record<string, unknown>): string =>
    normalizarDni(
      item.dni ??
      item.dni_paciente ??
      item.dniPaciente ??
      item.numero_documento ??
      item.numeroDocumento ??
      item.documento ??
      item.doc ??
      ''
    );

  const extractTriajeByDni = (raw: unknown, dni: string): Record<string, unknown> | null => {
    const objetivo = normalizarDni(dni);
    if (!objetivo) return null;

    if (Array.isArray(raw)) {
      for (const it of raw) {
        const found = extractTriajeByDni(it, objetivo);
        if (found) return found;
      }
      return null;
    }

    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const nested = obj.data;
    if (nested != null) {
      const foundNested = extractTriajeByDni(nested, objetivo);
      if (foundNested) return foundNested;
    }
    return getDniFromTriajeItem(obj) === objetivo ? obj : null;
  };

  const obtenerTriajePorDni = async (dni: string): Promise<unknown | null> => {
    if (!dni.trim()) return null;
    const encoded = encodeURIComponent(dni.trim());
    const targets = [
      `/api/triaje?dni=${encoded}`,
        `/api/triaje`,
      `/api/triaje/dni/${encoded}`,
      `${getBackendTriajeBase().replace(/\/+$/g, '')}/dni/${encoded}`,
      `${getBackendTriajeBase().replace(/\/+$/g, '')}/${encoded}`,
      `${getBackendTriajeBase().replace(/\/+$/g, '')}?dni=${encoded}`,
      `${getBackendTriajeBase().replace(/\/+$/g, '')}`,
    ];

    for (const url of targets) {
      try {
        const res = await fetch(url, { method: 'GET', cache: 'no-store' });
        if (!res.ok) continue;
        const body = await res.json().catch(() => ({}));
        const item = extractTriajeByDni(body, dni);
        if (item) return { data: item };
      } catch {
        // probar siguiente endpoint
      }
    }
    return null;
  };

  const aplicarTriajeAlFormulario = (item: Record<string, unknown>) => {
    setFormData((prev) => ({
      ...prev,
      peso: String(item.peso ?? prev.peso ?? '').trim(),
      talla: String(item.talla ?? prev.talla ?? '').trim(),
      temperatura: String(item.temperatura ?? prev.temperatura ?? '').trim(),
      imc: String(item.imc ?? prev.imc ?? '').trim(),
      condicionInmunologica: String(
        item.condicion_inmunologica ?? item.condicioninmunologica ?? prev.condicionInmunologica ?? ''
      ).trim(),
      enfermedadesHereditarias: String(
        item.enfermedades_hereditarias ?? item.enfermedadeshereditarias ?? prev.enfermedadesHereditarias ?? ''
      ).trim(),
      medicamentos: String(item.medicamentos ?? prev.medicamentos ?? '').trim(),
    }));
  };

  const cargarTriajeDesdeBd = async (dni: string) => {
    const raw = await obtenerTriajePorDni(dni);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const item = raw as Record<string, unknown>;
    const nested = item.data;
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      aplicarTriajeAlFormulario(nested as Record<string, unknown>);
      return;
    }
    aplicarTriajeAlFormulario(item);
  };

  useEffect(() => {
    if (activeTab !== 'triaje' || !formData.dni.trim()) return;
    void cargarTriajeDesdeBd(formData.dni.trim());
  }, [activeTab, formData.dni]);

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

    let seguimientos: EvolucionApiItem[] = [];
    try {
      let evolRes = await fetch(`/api/evolucion-clinica/dni/${encodeURIComponent(docClave)}`);
      if (evolRes.status === 502) {
        try {
          evolRes = await fetch(`${getBackendEvolucionBase()}/dni/${encodeURIComponent(docClave)}`);
        } catch {
          /* ignorar */
        }
      }
      if (evolRes.ok) {
        const evolJson = await evolRes.json();
        const parsed = dedupePorCodigoEvolucion(
          filtrarEvolucionesPorDni(
            filtrarEvolucionesPersistidasEnBd(parsearListaEvolucionApi(evolJson)),
            docClave
          )
        );
        seguimientos = [...parsed].sort((a, b) => {
          const aMs = a.fecha_hora ? new Date(a.fecha_hora).getTime() : 0;
          const bMs = b.fecha_hora ? new Date(b.fecha_hora).getTime() : 0;
          return aMs - bMs;
        });
      }
    } catch {
      seguimientos = [];
    }

    setSeguimientosExistentes(seguimientos);
    setSeguimientoTabActiva(0);

    const ultimoSeguimiento = seguimientos.length > 0 ? seguimientos[seguimientos.length - 1] : undefined;
    if (ultimoSeguimiento) {
      const codigoBd = String(ultimoSeguimiento.codigo_historia || '').trim();
      const resumenDesdeEv = [
        ultimoSeguimiento.diagnostico && `Dx: ${ultimoSeguimiento.diagnostico}`,
        ultimoSeguimiento.sintomas && `Síntomas: ${ultimoSeguimiento.sintomas}`,
        ultimoSeguimiento.tratamiento && `Tratamiento: ${ultimoSeguimiento.tratamiento}`,
        ultimoSeguimiento.observaciones && `Obs.: ${ultimoSeguimiento.observaciones}`,
      ]
        .filter(Boolean)
        .join('\n');
      setFormData((prev) => ({
        ...prev,
        codigo: codigoBd || prev.codigo,
        diagnostico: ultimoSeguimiento.diagnostico || prev.diagnostico,
        doctorEspecialista: ultimoSeguimiento.medico_id || prev.doctorEspecialista,
        resumenClinico: resumenDesdeEv || ultimoSeguimiento.observaciones || prev.resumenClinico,
      }));
    }

    setIsAdmisionBloqueada(true);
    setActiveTab('admision');
    void cargarTriajeDesdeBd(docClave);
  };

  const handleValidar = async () => {
    const docInput = document.getElementsByName('dni')[0] as HTMLInputElement;
    if (docInput && !docInput.reportValidity()) return;

    setIsValidando(true);
    setValidacionError('');
    setResumenValidacion(null);
    setAdmisionGuardadaParaDni('');
    setTriajeGuardadoParaDni('');
    setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
    try {
      const codigoDoc = formData.tipoDocumento.trim().toUpperCase() || 'DNI';
      const numeroDoc = formData.dni.trim();
      const dniNormalizado = esCodigoDni(codigoDoc)
        ? numeroDoc.replace(/\D/g, '')
        : numeroDoc;
      limpiarCamposTriajeYClinicos();

      const consulta = await consultarAdmisionPaciente(
        codigoDoc,
        numeroDoc,
        formData.tipoDocumentoId,
        getBackendOrigin()
      );
      const { ok, status, adm, serverMessage, filaDesdeListadoPaciente } = consulta;

      if (!adm.exists) {
        if (status === 404) {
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
          limpiarCamposTriajeYClinicos();
          setSeguimientosExistentes([]);
          setSeguimientoTabActiva(0);
          setHistoriaExistenteId(null);
          setIsAdmisionBloqueada(false);
          setResumenValidacion('nuevo');
          setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
          setActiveTab('admision');
          return;
        }

        if (!ok || status === 502 || status >= 500) {
          setValidacionError(mensajeUsuarioValidacionDocumento(status, serverMessage));
          return;
        }
      }

      if (!ok && !adm.exists) {
        setValidacionError(mensajeUsuarioValidacionDocumento(status, serverMessage));
        return;
      }

      if (adm.exists && adm.data) {
        setMetaPacienteAdmision({
          fila: adm.data,
          desdePacienteApi: !!filaDesdeListadoPaciente,
        });
        await continuarFlujoPacienteEncontrado(adm.data, dniNormalizado);
        return;
      }
    } catch (error) {
      console.error('Error consultando paciente:', error);
      setValidacionError(
        'No se pudo conectar con el servidor. Comprueba que Next esté en marcha y que el backend responda.'
      );
      setSeguimientosExistentes([]);
      setSeguimientoTabActiva(0);
      setHistoriaExistenteId(null);
      setIsAdmisionBloqueada(false);
      setMetaPacienteAdmision({ fila: null, desdePacienteApi: false });
    } finally {
      setIsValidando(false);
    }
  };

  const generoParaBackend = (genero: string) => {
    if (genero === 'Masculino') return 'M';
    if (genero === 'Femenino') return 'F';
    return genero;
  };

  const construirPayloadAdmision = () => {
    const doc = formData.dni.trim();
    const apellidoPaterno = formData.apellidoPaterno.trim();
    const apellidoMaterno = formData.apellidoMaterno.trim();
    const apellidosCompletos = [apellidoPaterno, apellidoMaterno].filter(Boolean).join(' ').trim();
    const edad = Number.parseInt(String(formData.edad).trim(), 10);
    const fechaAdmisionFinal = formData.fechaAdmision || obtenerFechaPeruHoy();

    const codigo = formData.tipoDocumento.trim().toUpperCase();
    const idPaciente = idPacienteParaPostAdmision(
      metaPacienteAdmision.fila,
      metaPacienteAdmision.desdePacienteApi
    );
    const base = {
      tipoDocumento: codigo,
      tipo_documento: codigo,
      tipo_documento_id: formData.tipoDocumentoId,
      dni: esCodigoDni(codigo) ? doc : '',
      ce: codigo === 'CE' ? doc : '',
      numero_documento: doc,
      name: formData.nombrePaciente.trim(),
      lastname: apellidosCompletos || apellidoPaterno || apellidoMaterno,
      apellido_paterno: apellidoPaterno,
      apellido_materno: apellidoMaterno,
      lastname2: apellidoMaterno,
      genero: generoParaBackend(formData.genero),
      gender: formData.genero,
      birthdate: formData.fechaNacimiento || null,
      age: Number.isNaN(edad) ? null : edad,
      phone: formData.telefono.trim(),
      email: formData.email.trim(),
      addres: formData.direccion.trim(),
      address: formData.direccion.trim(),
      ...(formData.direccionLat.trim() && formData.direccionLng.trim()
        ? {
            latitud: Number(formData.direccionLat),
            longitud: Number(formData.direccionLng),
            latitude: Number(formData.direccionLat),
            longitude: Number(formData.direccionLng),
            lat: Number(formData.direccionLat),
            lng: Number(formData.direccionLng),
          }
        : {}),
      fecha: fechaAdmisionFinal,
      fecha_admision: fechaAdmisionFinal,
    };
    if (idPaciente != null) {
      return {
        ...base,
        paciente_id: idPaciente,
        id_paciente: idPaciente,
      };
    }
    return base;
  };

  const guardarAdmisionEnBd = async () => {
    if (isAdmisionBloqueada) return;

    const dniTrim = formData.dni.trim();
    if (dniTrim && admisionGuardadaParaDni === dniTrim) return;

    const payload = construirPayloadAdmision();
    let res = await fetch('/api/admision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.status === 502) {
      const origin = getBackendOrigin();
      for (const url of [`${origin}/api/admision`, `${origin}/admision`]) {
        try {
          const direct = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (direct.status !== 502) {
            res = direct;
            break;
          }
        } catch {
          /* intentar siguiente URL */
        }
      }
    }

    const resBody = await res.json().catch(() => ({}));

    if (!res.ok && res.status !== 409) {
      const msg =
        typeof (resBody as { message?: unknown })?.message === 'string'
          ? (resBody as { message: string }).message
          : `No se pudo guardar la admisión en BD (código ${res.status}).`;
      throw new Error(msg);
    }

    const codigoDoc = formData.tipoDocumento.trim().toUpperCase() || 'DNI';
    const numeroNorm = esCodigoDni(codigoDoc) ? dniTrim.replace(/\D/g, '') : dniTrim;
    let fila = extraerFilaAdmisionDeRespuesta(resBody);
    if (!fila && numeroNorm) {
      const consulta = await consultarAdmisionPaciente(
        codigoDoc,
        numeroNorm,
        formData.tipoDocumentoId,
        getBackendOrigin()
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
  };

  const construirPayloadTriaje = () => {
    const dniRaw = formData.dni.trim();
    const toNumberOrNull = (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return null;
      const parsed = Number(trimmed.replace(',', '.'));
      return Number.isFinite(parsed) ? parsed : null;
    };
    const toIntegerOrNull = (value: string) => {
      const numeric = toNumberOrNull(value);
      if (numeric == null) return null;
      return Math.round(numeric);
    };
    const toTextOrNull = (value: string) => {
      const trimmed = value.trim();
      return trimmed || null;
    };

    // El backend de triaje (3006) falla con 500 cuando recibe campos extra.
    // Enviar solo columnas soportadas evita el "Internal server error".
    return {
      dni: toIntegerOrNull(dniRaw),
      peso: toNumberOrNull(formData.peso),
      talla: toIntegerOrNull(formData.talla),
      temperatura: toIntegerOrNull(formData.temperatura),
      imc: toIntegerOrNull(formData.imc),
      condicioninmunologica: toTextOrNull(formData.condicionInmunologica),
      enfermedadeshereditarias: toTextOrNull(formData.enfermedadesHereditarias),
      medicamentos: toTextOrNull(formData.medicamentos),
    };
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

  const guardarTriajeEnBd = async () => {
    const dniTrim = formData.dni.trim();
    if (!dniTrim) return;

    const payload = construirPayloadTriaje();
    let res = await fetch('/api/triaje', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.status === 502) {
      try {
        res = await fetch(getBackendTriajeBase(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } catch {
        // mantener respuesta del proxy
      }
    }

    if (!res.ok && res.status !== 409) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.message === 'string'
          ? errJson.message
          : `No se pudo guardar el triaje en BD (código ${res.status}).`;
      throw new Error(msg);
    }

    const verificadoEnGet = await obtenerTriajePorDni(dniTrim);
    if (!verificadoEnGet) {
      // No bloquear el flujo por latencia eventual del backend:
      // el POST ya fue aceptado y el GET puede tardar en reflejarse.
      console.warn('Triaje POST OK pero GET aún no lo refleja para DNI:', dniTrim);
    }

    setTriajeGuardadoParaDni(dniTrim);
  };

  const handleIrANuevoSeguimiento = async () => {
    if (isSaving) return;

    const nombreCompleto = construirNombreCompletoSinDuplicados(
      formData.nombrePaciente,
      formData.apellidoPaterno,
      formData.apellidoMaterno
    );
    if (!nombreCompleto || !formData.dni.trim() || !formData.diagnostico.trim() || !formData.doctorEspecialista.trim()) {
      setSaveError('Completa los campos obligatorios: paciente, DNI, diagnóstico y doctor especialista.');
      return;
    }

    setSaveError('');
    setIsSaving(true);

    const motivoText = `[Registro]\nInmuno: ${formData.condicionInmunologica}\nHereditarias: ${formData.enfermedadesHereditarias}`;
    const antecedentesText = `Género: ${formData.genero}\nMedicamentos: ${formData.medicamentos}\nTriaje: Peso ${formData.peso}kg, Talla ${formData.talla}m, Temp ${formData.temperatura}°C, IMC ${formData.imc}`;
    const resumenClinico = formData.resumenClinico.trim() || `Dx: ${formData.diagnostico}. Dr(a): ${formData.doctorEspecialista}. Estado: ${formData.estado}.`;
    const now = new Date();
    const fechaRegistro = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
    const dniTrim = formData.dni.trim();
    const existentePorDni = historias.find((h) => h.dni?.trim() === dniTrim);
    const codigoFinal = formData.codigo.trim() || existentePorDni?.codigo || autoGeneratedCode;
    const evolucionLinea = `Actualización ${fechaRegistro}: ${formData.diagnostico}. Triaje IMC ${formData.imc || '—'}.`;
    const evolucionBd =
      evaluacionesDistintas > 0
        ? `Evaluaciones clínicas previas en BD: ${evaluacionesDistintas} distinta(s).`
        : '';

    try {
      await guardarAdmisionEnBd();
      await guardarTriajeEnBd();

      let idDestino = historiaExistenteId;
      if (existentePorDni) {
        updateHistoria(existentePorDni.id, {
          codigo: codigoFinal,
          paciente: nombreCompleto,
          edad: Math.max(0, Number.parseInt(String(formData.edad).trim(), 10) || 0),
          tipoDocumento: formData.tipoDocumento,
          dni: dniTrim,
          distrito: formData.direccion,
          diagnostico: formData.diagnostico,
          terapeuta: formData.doctorEspecialista || existentePorDni.terapeuta,
          estado: formData.estado,
          ultimaActualizacion: fechaRegistro,
          // Triaje sustituye al previo (no concatenar) para que el PDF
          // muestre solo la versión actual y no se duplique.
          motivo: motivoText,
          antecedentes: antecedentesText,
          resumenClinico,
          genero: formData.genero,
          telefono: formData.telefono,
          email: formData.email,
          fechaPrimeraConsulta: formData.fechaPrimeraConsulta,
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
          edad: Math.max(0, Number.parseInt(String(formData.edad).trim(), 10) || 0),
          tipoDocumento: formData.tipoDocumento,
          dni: dniTrim,
          fechaIngreso: fechaRegistro,
          terapeuta: formData.doctorEspecialista || 'Sin asignar',
          distrito: formData.direccion,
          diagnostico: formData.diagnostico,
          estado: formData.estado,
          ultimaActualizacion: fechaRegistro,
          proximaEvaluacion: 'Por definir',
          motivo: motivoText,
          antecedentes: antecedentesText,
          planTerapeutico: 'Pendiente de tratamiento clínico',
          evolucion: fusionarTextoCampo(evolucionBd, 'Registro inicial de admisión y triaje.'),
          resumenClinico,
          genero: formData.genero,
          telefono: formData.telefono,
          email: formData.email,
          fechaPrimeraConsulta: formData.fechaPrimeraConsulta,
        });
      }

      if (idDestino != null) {
        const fechaCita = formData.fechaPrimeraConsulta
          ? isoToDdMmYyyy(formData.fechaPrimeraConsulta)
          : fechaHoyPeruStr();
        const horaCita = horaActualPeruHHmm();
        const areaClinica = formData.diagnostico.trim() || 'Consulta clínica';
        const terapeuta = formData.doctorEspecialista.trim() || 'Por asignar';
        const existeCitaSimilar = citas.some(
          (c) =>
            c.dni.trim() === dniTrim &&
            c.fecha === fechaCita &&
            c.hora === horaCita &&
            c.estado !== 'Cancelada'
        );
        if (!existeCitaSimilar) {
          const nextCitaId = (citas.length ? Math.max(...citas.map((c) => c.id)) : 0) + 1;
          const citaNueva: Cita = {
            id: nextCitaId,
            paciente: nombreCompleto,
            dni: dniTrim,
            areaClinica,
            fecha: fechaCita,
            hora: horaCita,
            estado: 'Pendiente',
            terapeuta,
            notas: `Generada automáticamente desde Historia Clínica ${codigoFinal}.`,
          };
          addCita(citaNueva);
        }
        setHistoriaExistenteId(idDestino);
        router.push(`/dashboard/historias-clinicas/${idDestino}/seguimiento/nuevo`);
      }
    } catch (err) {
      setSaveError(getErrorMessage(err, 'No se pudo guardar la admisión en BD.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleNextToTriaje = async () => {
    if (isSaving) return;
    if (isAdmisionBloqueada) {
      setSaveError('');
      setActiveTab('triaje');
      return;
    }
    const form = document.getElementById('historiaForm') as HTMLFormElement;
    if (form && form.reportValidity()) {
      setSaveError('');
      setIsSaving(true);
      try {
        await guardarAdmisionEnBd();
      } catch (err) {
        setSaveError(getErrorMessage(err, 'No se pudo guardar la admisión en BD.'));
        setIsSaving(false);
        return;
      }
      setIsSaving(false);
      setActiveTab('triaje');
    }
  };

  const handleGuardarTriajeYContinuar = async () => {
    if (isSaving) return;
    const siguienteTab: TabType = isAdmisionBloqueada ? 'seguimientos' : 'clinicos';
    if (!formData.dni.trim()) {
      setSaveError('Valida el DNI antes de continuar desde Triaje.');
      return;
    }
    setSaveError('');
    setIsSaving(true);
    try {
      // SIEMPRE hacer POST en triaje al avanzar para generar histórico por visita.
      await guardarTriajeEnBd();
      setActiveTab(siguienteTab);
    } catch (err) {
      setSaveError(getErrorMessage(err, 'No se pudo guardar el triaje en BD.'));
      return;
    } finally {
      setIsSaving(false);
    }
  };

  /** Datos Clínicos solo se llena la primera vez (médico inicial). Si ya hay
   *  evoluciones (EV) registradas en BD, queda en solo lectura. */
  const datosClinicosBloqueados = evaluacionesDistintas > 0;

  const tabButtonClass = (tab: TabType) =>
    `group relative overflow-hidden px-5 py-3 text-base font-semibold rounded-2xl transition-all duration-300 ease-out ${
      activeTab === tab
        ? 'bg-gradient-to-r from-green-600 via-emerald-500 to-teal-500 text-white shadow-lg shadow-green-200 scale-[1.02]'
        : 'text-gray-600 hover:-translate-y-0.5 hover:bg-green-50 hover:text-green-700'
    }`;

  const panelClass = 'space-y-6 animate-tab-in';
  const tabSteps: TabType[] = ['validacion', 'admision', 'triaje', 'clinicos', 'seguimientos'];
  const activeTabProgress = ((tabSteps.indexOf(activeTab) + 1) / tabSteps.length) * 100;
  const triajeSoloLectura = isValidando;

  return (
    <div className="relative max-w-[1280px] mx-auto pb-12 px-2 md:px-4">
      <div aria-hidden className="pointer-events-none absolute -top-8 right-10 h-36 w-36 rounded-full bg-green-200/40 blur-3xl animate-soft-float" />
      <div aria-hidden className="pointer-events-none absolute top-44 -left-8 h-44 w-44 rounded-full bg-emerald-100/60 blur-3xl animate-soft-float" />
      <div className="relative space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-3xl border border-white/70 bg-white/70 px-5 py-4 shadow-lg shadow-emerald-100/50 backdrop-blur">
        <div>
          <Link href="/dashboard/historias-clinicas" className="inline-flex items-center text-base font-semibold text-green-600 hover:text-green-800 mb-2 transition-colors">
            <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            Volver a Historias Clínicas
          </Link>
          <h1 className="bg-gradient-to-r from-gray-900 via-green-800 to-emerald-600 bg-clip-text text-3xl md:text-4xl font-extrabold text-transparent tracking-tight">Nueva Historia Clínica</h1>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap gap-2 rounded-3xl border border-green-100 bg-white/85 p-2 shadow-xl shadow-emerald-100/60 backdrop-blur">
        <button
          onClick={() => setActiveTab('validacion')}
          className={tabButtonClass('validacion')}
        >
          Validación
        </button>
        <button
          onClick={() => setActiveTab('admision')}
          className={tabButtonClass('admision')}
        >
          Admisión
        </button>
        <button
          onClick={() => setActiveTab('triaje')}
          className={tabButtonClass('triaje')}
        >
          Triaje
        </button>
        <button
          onClick={() => setActiveTab('clinicos')}
          className={tabButtonClass('clinicos')}
        >
          Datos Clínicos
        </button>
        <button
          onClick={() => setActiveTab('seguimientos')}
          className={tabButtonClass('seguimientos')}
        >
          Seguimiento clínico
          {evaluacionesDistintas > 0 ? ` (${evaluacionesDistintas})` : ''}
        </button>
      </div>
      <div className="rounded-full bg-white/70 p-1 shadow-inner shadow-green-100">
        <div
          className="h-2 rounded-full bg-gradient-to-r from-green-500 via-emerald-400 to-teal-400 transition-all duration-500 ease-out"
          style={{ width: `${activeTabProgress}%` }}
        />
      </div>

      <form
        id="historiaForm"
        onSubmit={(e) => e.preventDefault()}
        className="bg-white/95 rounded-3xl border border-green-100 shadow-2xl shadow-emerald-100/60 overflow-hidden backdrop-blur transition-all duration-500 [&_label]:text-[15px] [&_label]:font-semibold [&_input]:text-base [&_input]:py-3 [&_input]:px-3 [&_input]:transition-all [&_input]:duration-200 [&_input:focus]:border-green-500 [&_input:focus]:ring-4 [&_input:focus]:ring-green-100 [&_select]:text-base [&_select]:py-3 [&_select]:px-3 [&_select]:transition-all [&_select]:duration-200 [&_select:focus]:border-green-500 [&_select:focus]:ring-4 [&_select:focus]:ring-green-100 [&_textarea]:text-base [&_textarea]:py-3 [&_textarea]:px-3 [&_textarea]:transition-all [&_textarea]:duration-200 [&_textarea:focus]:border-green-500 [&_textarea:focus]:ring-4 [&_textarea:focus]:ring-green-100"
      >
        <div className="p-7 md:p-10">

          {/* TAB 0: VALIDACIÓN */}
          {activeTab === 'validacion' && (
            <section className={panelClass}>
              <h3 className="text-2xl font-bold text-gray-800 border-b pb-3">Validación de Paciente</h3>
              <p className="text-base text-gray-600 mb-4">
                Al validar se llama{' '}
                <code className="text-[11px] bg-gray-100 px-1 rounded">
                  GET /api/paciente/buscar-documento?tipo=&amp;numero=
                </code>{' '}
                (el <strong>tipo</strong> es el id del tipo de documento del desplegable). Si existe el paciente, los
                datos se muestran en <strong>Admisión</strong>. Si no, se intenta admisión. Tipos de documento desde{' '}
                <code className="text-[11px] bg-gray-100 px-1 rounded">
                  GET /api/tablas-maestras/tipo-documento/activos
                </code>
                .
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Documento de identidad
                    {cargandoTipos ? (
                      <span className="ml-2 text-xs font-normal text-gray-400">(cargando tipos…)</span>
                    ) : null}
                  </label>
                  <div className="flex bg-gray-50/50 rounded-xl border border-gray-200 overflow-hidden focus-within:ring-2 focus-within:ring-green-500 focus-within:border-green-500 transition-colors">
                    {selectTipoDocumento()}
                    <div className="w-px bg-gray-200"></div>
                    <input required name="dni" value={formData.dni} onChange={handleChange} placeholder={esCodigoDni(formData.tipoDocumento) ? '8 dígitos' : 'Número de documento'} className="w-full text-sm border-none bg-transparent py-2.5 px-3 focus:ring-0" maxLength={esCodigoDni(formData.tipoDocumento) ? 8 : 20} pattern={esCodigoDni(formData.tipoDocumento) ? '\\d{8}' : undefined} title={esCodigoDni(formData.tipoDocumento) ? 'Debe contener 8 dígitos numéricos' : `Número de ${etiquetaTipoDocumento(tiposDocumento, formData.tipoDocumento)}`} />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Tipos desde{' '}
                    <code className="text-[11px]">GET /api/tablas-maestras/tipo-documento/activos</code>
                  </p>
                </div>
              </div>

              {resumenValidacion === 'encontrado' && formData.nombrePaciente.trim() && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 max-w-2xl space-y-3">
                  <p className="text-sm font-semibold text-emerald-900">Paciente encontrado (buscar-documento)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-emerald-900/90">
                    <p>
                      <span className="font-medium">Nombre:</span>{' '}
                      {[formData.nombrePaciente, formData.apellidoPaterno, formData.apellidoMaterno]
                        .filter(Boolean)
                        .join(' ')}
                    </p>
                    <p>
                      <span className="font-medium">Documento:</span> {formData.tipoDocumento} {formData.dni}
                    </p>
                    <p>
                      <span className="font-medium">Género:</span> {formData.genero || '—'}
                    </p>
                    <p>
                      <span className="font-medium">Edad:</span>{' '}
                      {formData.edad ? `${formData.edad} años` : '—'}
                    </p>
                    <p>
                      <span className="font-medium">Teléfono:</span> {formData.telefono || '—'}
                    </p>
                    <p>
                      <span className="font-medium">Correo:</span> {formData.email || '—'}
                    </p>
                    {formData.direccion ? (
                      <p className="sm:col-span-2">
                        <span className="font-medium">Dirección:</span> {formData.direccion}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-xs text-emerald-800">
                    Misma información en <strong>Admisión</strong> (desde paciente o admisión). Al avanzar a{' '}
                    <strong>Triaje</strong> el guardado incluirá <code className="text-[11px]">paciente_id</code> si la
                    validación usó{' '}
                    <code className="text-[11px]">GET /api/paciente/buscar-documento</code>.
                  </p>
                </div>
              )}

              {resumenValidacion === 'nuevo' && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 max-w-2xl">
                  No hay registro de admisión para este documento. Complete los datos en la pestaña{' '}
                  <strong>Admisión</strong>.
                </div>
              )}

              {validacionError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800 max-w-2xl whitespace-pre-line">
                  {validacionError}
                </div>
              )}
              <div className="flex justify-start mt-4 pt-4 border-t border-gray-100">
                <button type="button" onClick={handleValidar} disabled={isValidando} className="bg-green-600 text-white px-7 py-3.5 rounded-xl text-base font-semibold shadow-sm hover:bg-green-700 transition disabled:opacity-75 disabled:cursor-wait">
                  {isValidando ? 'Consultando BD...' : 'Validar y Continuar'}
                </button>
              </div>
            </section>
          )}

          {/* TAB 1: ADMISIÓN */}
          {activeTab === 'admision' && (
            <section className={panelClass}>
              <h3 className="text-2xl font-bold text-gray-800 border-b pb-3">Datos del paciente (Admisión)</h3>
              {isAdmisionBloqueada && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  Datos cargados desde la validación (paciente o admisión en BD). Solo lectura hasta terminar el
                  registro. Al guardar admisión se envía el vínculo de paciente si el backend lo requiere.
                </div>
              )}
              <fieldset disabled={isAdmisionBloqueada} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 disabled:opacity-80">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nombres</label>
                  <input required name="nombrePaciente" value={formData.nombrePaciente} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ape. Paterno</label>
                  <input required name="apellidoPaterno" value={formData.apellidoPaterno} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ape. Materno</label>
                  <input name="apellidoMaterno" value={formData.apellidoMaterno} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Documento de identidad
                    {cargandoTipos ? (
                      <span className="ml-2 text-xs font-normal text-gray-400">(cargando tipos…)</span>
                    ) : null}
                  </label>
                  <div className="flex bg-gray-50/50 rounded-xl border border-gray-200 overflow-hidden focus-within:ring-2 focus-within:ring-green-500 focus-within:border-green-500 transition-colors">
                    {selectTipoDocumento()}
                    <div className="w-px bg-gray-200"></div>
                    <input required name="dni" value={formData.dni} onChange={handleChange} placeholder={esCodigoDni(formData.tipoDocumento) ? '8 dígitos' : 'Número de documento'} className="w-full text-sm border-none bg-transparent py-2.5 px-3 focus:ring-0" maxLength={esCodigoDni(formData.tipoDocumento) ? 8 : 20} pattern={esCodigoDni(formData.tipoDocumento) ? '\\d{8}' : undefined} title={esCodigoDni(formData.tipoDocumento) ? 'Debe contener 8 dígitos numéricos' : `Número de ${etiquetaTipoDocumento(tiposDocumento, formData.tipoDocumento)}`} />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Género</label>
                  <select required name="genero" value={formData.genero} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50">
                    <option value="" disabled>Seleccione</option>
                    <option value="Femenino">Femenino</option>
                    <option value="Masculino">Masculino</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Nacimiento</label>
                  <input type="date" max="9999-12-31" name="fechaNacimiento" value={formData.fechaNacimiento} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Edad</label>
                  <input required name="edad" value={formData.edad} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                  <input type="tel" name="telefono" value={formData.telefono} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div className="md:col-span-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">E-mail</label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <AddressMapPicker
                  disabled={isAdmisionBloqueada}
                  value={{
                    direccion: formData.direccion,
                    lat: formData.direccionLat,
                    lng: formData.direccionLng,
                  }}
                  onChange={(next) =>
                    setFormData((prev) => ({
                      ...prev,
                      direccion: next.direccion,
                      direccionLat: next.lat,
                      direccionLng: next.lng,
                    }))
                  }
                />
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Admisión</label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      max="9999-12-31"
                      name="fechaAdmision"
                      value={formData.fechaAdmision}
                      onChange={handleChange}
                      className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, fechaAdmision: obtenerFechaPeruHoy() }))
                      }
                      className="shrink-0 rounded-xl border border-green-600 bg-white px-3 py-2 text-sm font-semibold text-green-700 hover:bg-green-50"
                      title="Usar fecha actual (hora peruana)"
                    >
                      Hoy
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Por defecto se registra con la fecha actual en hora peruana. Puedes elegir otra fecha si lo necesitas.
                  </p>
                </div>
              </fieldset>
              {saveError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {saveError}
                </div>
              )}
              <div className="flex justify-end pt-4">
                <button
                  type="button"
                  onClick={handleNextToTriaje}
                  disabled={isSaving}
                  className="bg-green-600 text-white px-7 py-3 rounded-xl text-base font-semibold disabled:opacity-60 disabled:cursor-wait"
                >
                  {isSaving
                    ? 'Guardando admisión...'
                    : isAdmisionBloqueada
                      ? 'Actualizando información'
                      : 'Siguiente: Triaje'}
                </button>
              </div>
            </section>
          )}

          {/* TAB 2: TRIAJE */}
          {activeTab === 'triaje' && (
            <section className={panelClass}>
              <h3 className="text-2xl font-bold text-gray-800 border-b pb-3">Acta de Triaje</h3>
              {isValidando && (
                <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                  Cargando información por DNI, espere un momento...
                </div>
              )}

              {/* Vista previa de Admisión (estilo equivalente a Datos Clínicos) */}
              {formData.dni && (
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 grid grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div className="col-span-full font-bold text-blue-800 uppercase tracking-tight">Resumen de Admisión:</div>
                  <p><span className="font-semibold">Paciente:</span> {formData.nombrePaciente || '---'} {formData.apellidoPaterno} {formData.apellidoMaterno}</p>
                  <p><span className="font-semibold">DNI:</span> {formData.dni || '---'}</p>
                  <p><span className="font-semibold">Edad:</span> {formData.edad || '---'} años</p>
                  <p><span className="font-semibold">Género:</span> {formData.genero || '---'}</p>
                  <p><span className="font-semibold">Teléfono:</span> {formData.telefono || '---'}</p>
                  <p><span className="font-semibold">E-mail:</span> {formData.email || '---'}</p>
                  <p className="col-span-2 md:col-span-3"><span className="font-semibold">Dirección:</span> {formData.direccion || '---'}</p>
                </div>
              )}

              <fieldset disabled={triajeSoloLectura} className="space-y-6 disabled:opacity-85">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Peso (kg)</label>
                    <input readOnly={triajeSoloLectura} name="peso" value={formData.peso} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Talla (m)</label>
                    <input readOnly={triajeSoloLectura} name="talla" value={formData.talla} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Temp (°C)</label>
                    <input readOnly={triajeSoloLectura} name="temperatura" value={formData.temperatura} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">IMC</label>
                    <input readOnly={triajeSoloLectura} name="imc" value={formData.imc} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Condición Inmunológica</label>
                    <input readOnly={triajeSoloLectura} name="condicionInmunologica" value={formData.condicionInmunologica} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed" placeholder="Alergias, vacunas, etc." />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Enfermedades Hereditarias</label>
                    <input readOnly={triajeSoloLectura} name="enfermedadesHereditarias" value={formData.enfermedadesHereditarias} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Medicamentos Administrados Regularmente</label>
                    <textarea readOnly={triajeSoloLectura} name="medicamentos" value={formData.medicamentos} onChange={handleChange} rows={2} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500 read-only:cursor-not-allowed" />
                  </div>
                </div>
              </fieldset>
              {saveError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {saveError}
                </div>
              )}
              <div className="flex justify-between pt-4">
                <button type="button" onClick={() => setActiveTab('admision')} className="text-gray-600 text-sm font-medium">Anterior</button>
                <button
                  type="button"
                  onClick={handleGuardarTriajeYContinuar}
                  disabled={isSaving}
                  className="bg-green-600 text-white px-7 py-3 rounded-xl text-base font-semibold disabled:opacity-60 disabled:cursor-wait"
                >
                  {isSaving
                    ? 'Guardando triaje...'
                    : (isAdmisionBloqueada ? 'Siguiente: Seguimiento clínico' : 'Siguiente: Datos Clinicos')}
                </button>
              </div>
            </section>
          )}

          {/* TAB 3: DATOS CLÍNICOS (CONSOLIDADO) */}
          {activeTab === 'clinicos' && (
            <section className={panelClass}>
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="text-2xl font-bold text-gray-800">Datos Clínicos</h3>
                <span className="text-xs font-mono font-bold bg-green-100 text-green-700 px-3 py-1 rounded-full">{formData.codigo}</span>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
                Esta es la <strong>primera atención del médico inicial</strong> (medicina interna). Se registra una sola vez:
                define el diagnóstico primario y luego el paciente pasa al especialista vía <strong>Seguimiento clínico</strong>.
                {datosClinicosBloqueados && (
                  <span className="block mt-1">
                    Ya existen <strong>{evaluacionesDistintas}</strong> evolución(es) en BD para este paciente, por lo que estos datos quedan <strong>bloqueados</strong>.
                  </span>
                )}
              </div>

              {/* Vista previa de lo que viene de Admisión y Triaje */}
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 grid grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                <div className="col-span-full font-bold text-blue-800 uppercase tracking-tight">Resumen de Admisión y Triaje:</div>
                <p><span className="font-semibold">Paciente:</span> {formData.nombrePaciente || '---'} {formData.apellidoPaterno} {formData.apellidoMaterno}</p>
                <p><span className="font-semibold">DNI:</span> {formData.dni || '---'}</p>
                <p><span className="font-semibold">Edad:</span> {formData.edad || '---'} años</p>
                <p><span className="font-semibold">Peso/Talla:</span> {formData.peso}kg / {formData.talla}m</p>
                <p><span className="font-semibold">IMC:</span> {formData.imc || '---'}</p>
                <p className="col-span-2"><span className="font-semibold">Medicación:</span> {formData.medicamentos || 'Ninguno'}</p>
              </div>

              <fieldset disabled={datosClinicosBloqueados} className="grid grid-cols-1 md:grid-cols-2 gap-6 disabled:opacity-80">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Diagnóstico Primario</label>
                  <input required name="diagnostico" value={formData.diagnostico} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Doctor que lo atiende</label>
                  <input required name="doctorEspecialista" value={formData.doctorEspecialista} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Primera Consulta</label>
                  <input type="date" name="fechaPrimeraConsulta" value={formData.fechaPrimeraConsulta} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Resumen Clínico</label>
                  <textarea
                    name="resumenClinico"
                    value={formData.resumenClinico}
                    onChange={handleChange}
                    rows={3}
                    className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500"
                    placeholder="Resumen corto en base a la información que brinda el doctor el día de la atención."
                  />
                </div>
                <p className="md:col-span-2 text-[12px] text-gray-500">
                  El <strong>Estado de Historia Clínica</strong> se mantiene <strong>Activa</strong> hasta este punto. Podrás cambiarlo desde la pestaña <strong>Seguimiento Clínico</strong>.
                </p>
              </fieldset>

              <div className="flex flex-wrap justify-between items-center gap-3 pt-8 border-t">
                <button type="button" onClick={() => setActiveTab('triaje')} className="text-gray-600 text-sm font-medium">
                  Regresar a Triaje
                </button>
                <div className="flex flex-wrap gap-3 justify-end">
                  <Link href="/dashboard/historias-clinicas" className="px-5 py-2.5 text-gray-500 text-sm">
                    Cancelar
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveTab('seguimientos')}
                    className="px-8 py-3.5 bg-green-600 text-white rounded-xl text-base font-bold shadow-lg hover:bg-green-700"
                  >
                    Siguiente: Seguimiento clínico
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: SEGUIMIENTOS CLÍNICOS (SOLO VISUALIZACIÓN) */}
          {activeTab === 'seguimientos' && (
            <section className={panelClass}>
              <div className="border-b pb-2">
                <h3 className="text-2xl font-bold text-gray-800">Seguimiento clínico</h3>
                <p className="text-sm text-gray-600 mt-1">
                  {evaluacionesDistintas > 0 ? (
                    <>
                      <strong>{evaluacionesDistintas}</strong> seguimiento
                      {evaluacionesDistintas === 1 ? '' : 's'} (EV) en BD o en esta sesión (solo lectura). Elige la
                      evolución en el desplegable; solo se muestran campos con dato registrado.
                    </>
                  ) : (
                    <>No hay evaluaciones previas en BD para este DNI. Puede guardar la historia con admisión, triaje y datos clínicos.</>
                  )}
                </p>
              </div>

              {evaluacionesDistintas > 0 && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 max-w-xl">
                  <label htmlFor="ev-seleccion-nueva-hc" className="text-sm font-semibold text-gray-700 shrink-0">
                    Evolución (EV)
                  </label>
                  <select
                    id="ev-seleccion-nueva-hc"
                    value={seguimientoTabActiva}
                    onChange={(e) => setSeguimientoTabActiva(Number(e.target.value))}
                    className="w-full min-w-0 flex-1 appearance-none rounded-xl border border-gray-200 bg-white py-2.5 pl-3 pr-10 text-sm font-mono font-semibold text-green-800 shadow-sm cursor-pointer bg-[length:1.25rem] bg-[right_0.65rem_center] bg-no-repeat focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/25"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2315803d'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`,
                    }}
                  >
                    {seguimientosExistentes.map((seg, index) => {
                      const codigoTab = etiquetasEvTabs[index] ?? seg.id_evolucion ?? seg.id ?? `Evaluación ${index + 1}`;
                      let fechaOpt = '';
                      if (seg.fecha_hora) {
                        const d = new Date(seg.fecha_hora);
                        if (!Number.isNaN(d.getTime())) {
                          fechaOpt = d.toLocaleDateString('es-PE', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          });
                        }
                      }
                      const label = fechaOpt ? `${codigoTab} · ${fechaOpt}` : codigoTab;
                      return (
                        <option key={`seg-ev-opt-${index}-${seg.fecha_hora || ''}-${String(seg.id_evolucion || seg.id || '')}`} value={index}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {evaluacionesDistintas > 0 && seguimientosExistentes[seguimientoTabActiva] && (() => {
                const s = seguimientosExistentes[seguimientoTabActiva];
                const codHc = textoSeguimientoBd(s.codigo_historia);
                const fechaH = textoSeguimientoBd(s.fecha_hora);
                const med = textoSeguimientoBd(s.medico_id);
                const area = textoSeguimientoBd(s.area_procedencia);
                const tipo = textoSeguimientoBd(s.tipo_atencion);
                const sint = textoSeguimientoBd(s.sintomas);
                const hall = textoSeguimientoBd(s.hallazgos);
                const dx = textoSeguimientoBd(s.diagnostico);
                const trat = textoSeguimientoBd(s.tratamiento);
                const obs = textoSeguimientoBd(s.observaciones);
                const field = (label: string, value: string, multiline = false) => (
                  <div className={multiline ? 'md:col-span-2' : ''}>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">{label}</label>
                    {multiline ? (
                      <textarea value={value} readOnly rows={2} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-100" />
                    ) : (
                      <input value={value} readOnly className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-100" />
                    )}
                  </div>
                );
                const hayAlguno = !!(codHc || fechaH || med || area || tipo || sint || hall || dx || trat || obs);
                if (!hayAlguno) {
                  return (
                    <p className="text-sm text-gray-500 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                      Esta evaluación no tiene campos de texto en la respuesta de la BD.
                    </p>
                  );
                }
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {codHc && field('Código Historia', codHc)}
                    {fechaH && field('Fecha y Hora', fechaH)}
                    {med && field('Médico', med)}
                    {area && field('Área de procedencia', area)}
                    {tipo && field('Tipo de Atención', tipo)}
                    {sint && field('Síntomas', sint, true)}
                    {hall && field('Hallazgos', hall, true)}
                    {dx && field('Diagnóstico', dx, true)}
                    {trat && field('Tratamiento', trat, true)}
                    {obs && field('Observaciones', obs, true)}
                  </div>
                );
              })()}

              {saveError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{saveError}</div>
              )}

              <div className="flex flex-wrap justify-between items-center gap-3 pt-8 border-t">
                <button type="button" onClick={() => setActiveTab('clinicos')} className="text-gray-600 text-sm font-medium">
                  Regresar a Datos Clínicos
                </button>
                <div className="flex flex-wrap gap-3 justify-end">
                  <button
                    type="button"
                    onClick={handleIrANuevoSeguimiento}
                    disabled={isSaving}
                    className="px-6 py-2.5 bg-white border border-green-600 text-green-700 rounded-xl text-sm font-semibold hover:bg-green-50 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    Nuevo seguimiento (formulario)
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      </form>
      </div>
    </div>
  );
}
