'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useAuthStore } from '@/store/useAuthStore';
import { getBackendEvolucionBase } from '@/lib/backendOrigin';
import {
  parsearListaEvolucionApi,
  filtrarEvolucionesPersistidasEnBd,
  fusionarEvolucionesApiYExtras,
  dedupeEvolucionesPorContenidoClinico,
  renumerarEvolucionesCorrelativoUi,
  siguienteCodigoEvolucionConsecutivo,
  normalizarCodigoEvolucion,
  evolucionItemDesdePostRespuesta,
  type EvolucionApiItem,
} from '@/lib/evolucionBd';

type EvolucionItem = EvolucionApiItem;

type RecargarEvolucionesOpciones = {
  /** Tras guardar, enfocar esta EV en el listado (correlativo EV-NNNN). */
  seleccionarIdEvolucion?: string;
};

export default function NuevoSeguimientoPage({ params }: { params: { id: string } }) {
  const historiaId = parseInt(params.id, 10);

  const { historias } = useHistoriasStore();
  const currentUser = useAuthStore(state => state.user);

  const historia = useMemo(
    () => historias.find((h) => h.id === historiaId),
    [historias, historiaId]
  );
  const [isLoadingSeguimiento, setIsLoadingSeguimiento] = useState(false);
  const [seguimientoCargado, setSeguimientoCargado] = useState(false);
  const [seguimientoError, setSeguimientoError] = useState('');
  const [isModoNuevoSeguimiento, setIsModoNuevoSeguimiento] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [seguimientosBd, setSeguimientosBd] = useState<EvolucionItem[]>([]);
  const [seguimientoActivoIndex, setSeguimientoActivoIndex] = useState<number | null>(null);
  const [seguimientoSuccess, setSeguimientoSuccess] = useState('');
  const [debugPostInfo, setDebugPostInfo] = useState('');
  const [siguienteIdPost, setSiguienteIdPost] = useState('EV-0001');
  const [isModoEditarFecha, setIsModoEditarFecha] = useState(false);
  const [fechaEdicion, setFechaEdicion] = useState('');
  const [isSavingFecha, setIsSavingFecha] = useState(false);
  const seguimientosBdRef = useRef<EvolucionItem[]>([]);

  useEffect(() => {
    seguimientosBdRef.current = seguimientosBd;
  }, [seguimientosBd]);

  // Form State
  const [formData, setFormData] = useState({
    idEvolucion: '',
    fechaHora: '',
    medico: currentUser ? `${currentUser.name} ${currentUser.lastname}` : '',
    areaProcedencia: currentUser?.area || '',
    tipoAtencion: 'Consulta',
    subjetivo: '', // Mantenemos la clave interna pero cambiamos el label
    objetivo: '',
    evaluacion: '',
    plan: '',
    observaciones: ''
  });

  const idEvolucionParaUi = (raw: string | null | undefined) => {
    const norm = normalizarCodigoEvolucion(raw);
    return norm || '';
  };

  const codigoEvolucionSeleccionLectura = useMemo(() => {
    if (seguimientoActivoIndex === null) return '';
    const seg = seguimientosBd[seguimientoActivoIndex];
    if (!seg) return '';
    return (
      idEvolucionParaUi(seg.id_evolucion) ||
      idEvolucionParaUi(String(seg.id ?? '')) ||
      ''
    );
  }, [seguimientoActivoIndex, seguimientosBd]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const parseFechaLocal = (value: unknown) => {
    if (typeof value !== 'string' || !value.trim()) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;

    const offsetMs = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
  };

  const normalizarNombre = (v: string) =>
    v
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');

  const colapsarPorCodigoEvolucion = (items: EvolucionItem[]): EvolucionItem[] => {
    const porCodigo = new Map<string, EvolucionItem>();
    for (const it of items) {
      const codigo =
        normalizarCodigoEvolucion(it.id_evolucion) ??
        normalizarCodigoEvolucion(String(it.id ?? '')) ??
        `__sin_codigo__${String(it.id ?? '')}@@${String(it.fecha_hora ?? '')}`;
      // Regla: el último item de ese código gana (permite que una edición reciente
      // reemplace fechas anteriores aunque sea una fecha "más antigua").
      porCodigo.set(codigo, it);
    }
    return Array.from(porCodigo.values());
  };

  const cargarItemEnFormulario = useCallback((item: EvolucionItem) => {
    setFormData((prev) => ({
      ...prev,
      idEvolucion:
        normalizarCodigoEvolucion(item.id_evolucion) ??
        normalizarCodigoEvolucion(String(item.id ?? '')) ??
        prev.idEvolucion,
      fechaHora: parseFechaLocal(item.fecha_hora) || prev.fechaHora,
      medico: item.medico_id || item.medico || prev.medico,
      areaProcedencia: item.area_procedencia || item.areaProcedencia || prev.areaProcedencia,
      tipoAtencion: item.tipo_atencion || item.tipoAtencion || prev.tipoAtencion,
      subjetivo: item.sintomas || item.subjetivo || prev.subjetivo,
      objetivo: item.hallazgos || item.objetivo || prev.objetivo,
      evaluacion: item.diagnostico || item.evaluacion || prev.evaluacion,
      plan: item.tratamiento || item.plan || prev.plan,
      observaciones: item.observaciones || prev.observaciones,
    }));
  }, []);

  const cargarEvolucionesDesdeBd = useCallback(async (
    recienGuardada?: EvolucionApiItem,
    opciones?: RecargarEvolucionesOpciones
  ) => {
    if (!historia?.dni?.trim()) return;
    setIsLoadingSeguimiento(true);
    setSeguimientoError('');

    try {
      const dniEncoded = encodeURIComponent(historia.dni.trim());
      let response = await fetch(`/api/evolucion-clinica/dni/${dniEncoded}`);

      if (response.status === 502) {
        try {
          response = await fetch(`${getBackendEvolucionBase()}/dni/${dniEncoded}`, {
            method: 'GET',
            cache: 'no-store',
          });
        } catch {
          // mantener response del proxy
        }
      }

      if (!response.ok) {
        setSeguimientoCargado(false);
        if (response.status !== 404) {
          setSeguimientoError('No se pudo consultar el seguimiento clínico del DNI.');
        }
        return;
      }

      const data = await response.json();
      const fromApi = dedupeEvolucionesPorContenidoClinico(
        filtrarEvolucionesPersistidasEnBd(parsearListaEvolucionApi(data))
      );
      const merged = dedupeEvolucionesPorContenidoClinico(
        fusionarEvolucionesApiYExtras(fromApi, recienGuardada ? [recienGuardada] : [])
      );
      const sortedItems = renumerarEvolucionesCorrelativoUi(colapsarPorCodigoEvolucion(merged));
      const nextForPost = siguienteCodigoEvolucionConsecutivo(sortedItems);

      setSeguimientosBd(sortedItems);
      setSiguienteIdPost(nextForPost);

      const seleccionarNorm = opciones?.seleccionarIdEvolucion
        ? normalizarCodigoEvolucion(opciones.seleccionarIdEvolucion)
        : undefined;
      let elegidoIndex: number | null = null;
      if (seleccionarNorm) {
        elegidoIndex = sortedItems.findIndex(
          (it) =>
            normalizarCodigoEvolucion(it.id_evolucion) === seleccionarNorm ||
            normalizarCodigoEvolucion(String(it.id ?? '')) === seleccionarNorm
        );
        if (elegidoIndex < 0) elegidoIndex = null;
      }

      if (sortedItems.length > 0) {
        const idx = elegidoIndex ?? 0;
        const elegido = sortedItems[idx];
        setSeguimientoActivoIndex(idx);
        setIsModoNuevoSeguimiento(false);
        setSeguimientoCargado(true);
        cargarItemEnFormulario(elegido);
      } else {
        setSeguimientoActivoIndex(null);
        setSeguimientoCargado(false);
        setIsModoNuevoSeguimiento(true);
        const sug = nextForPost;
        setFormData({
          idEvolucion: sug,
          fechaHora: '',
          medico: currentUser ? `${currentUser.name} ${currentUser.lastname}` : '',
          areaProcedencia: currentUser?.area || '',
          tipoAtencion: 'Consulta',
          subjetivo: '',
          objetivo: '',
          evaluacion: '',
          plan: '',
          observaciones: '',
        });
      }
    } catch {
      setSeguimientoCargado(false);
      setSeguimientosBd([]);
      setSeguimientoError('Error de conexión al consultar seguimiento clínico.');
    } finally {
      setIsLoadingSeguimiento(false);
    }
  }, [historia?.dni, historia?.id, historia?.codigo, currentUser, cargarItemEnFormulario]);

  useEffect(() => {
    if (!historia?.dni) return;
    cargarEvolucionesDesdeBd();
  }, [historia?.dni, cargarEvolucionesDesdeBd]);

  const fechaHoraParaBackend = (valor: string) => {
    if (!valor?.trim()) return '';
    return valor.length === 16 ? `${valor}:00` : valor;
  };

  const idEvolucionParaPost = (raw: string) => {
    return normalizarCodigoEvolucion(raw) || '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historia) return;
    if (isSaving) return;
    if (seguimientoCargado && !isModoNuevoSeguimiento) {
      setSeguimientoError('Para guardar una nueva evolución, primero pulsa "Agregar seguimiento".');
      setSeguimientoSuccess('');
      return;
    }
    const correlativoMostrado =
      formData.idEvolucion.trim() || siguienteIdPost;
    const idEvNorm = normalizarCodigoEvolucion(correlativoMostrado);
    if (!idEvNorm) {
      setSeguimientoError('No se pudo obtener el correlativo de evolución. Pulsa de nuevo «Agregar seguimiento».');
      setSeguimientoSuccess('');
      return;
    }
    const idEvPost = idEvolucionParaPost(correlativoMostrado);
    if (!idEvPost) {
      setSeguimientoError('No se pudo construir el ID de evolución (EV-0001).');
      setSeguimientoSuccess('');
      return;
    }

    setIsSaving(true);
    setSeguimientoError('');
    setSeguimientoSuccess('');
    setDebugPostInfo('');

    const payload = {
      codigo_historia: historia.codigo,
      dni_paciente: historia.dni?.trim() || '',
      id_evolucion: idEvPost,
      fecha_hora: fechaHoraParaBackend(formData.fechaHora),
      medico_id: formData.medico.trim(),
      area_procedencia: formData.areaProcedencia.trim(),
      tipo_atencion: formData.tipoAtencion.trim(),
      sintomas: formData.subjetivo.trim(),
      hallazgos: formData.objetivo.trim(),
      diagnostico: formData.evaluacion.trim(),
      tratamiento: formData.plan.trim(),
      observaciones: formData.observaciones.trim(),
    };

    try {
      let postTarget = '/api/evolucion-clinica';
      let res = await fetch(postTarget, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status === 502) {
        try {
          postTarget = `${getBackendEvolucionBase()}/`;
          res = await fetch(postTarget, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        } catch {
          // mantener res del proxy
        }
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        setDebugPostInfo(
          `POST ${postTarget} -> ${res.status}\nPayload: ${JSON.stringify(payload, null, 2)}\nRespuesta: ${JSON.stringify(errJson, null, 2)}`
        );
        const msg =
          typeof errJson?.message === 'string'
            ? errJson.message
            : `No se pudo guardar en el servidor (código ${res.status}).`;
        setSeguimientoError(msg);
        return;
      }

      const okJson = await res.json().catch(() => ({}));
      setDebugPostInfo(
        `POST ${postTarget} -> ${res.status}\nPayload: ${JSON.stringify(payload, null, 2)}\nRespuesta: ${JSON.stringify(okJson, null, 2)}`
      );

      const filaGuardada = evolucionItemDesdePostRespuesta(payload, okJson);
      const mergedPreview = renumerarEvolucionesCorrelativoUi(
        dedupeEvolucionesPorContenidoClinico(
          fusionarEvolucionesApiYExtras(seguimientosBd, [filaGuardada])
        )
      );
      setSeguimientosBd(mergedPreview);
      setSeguimientoSuccess('Seguimiento guardado correctamente en el servidor.');
      await cargarEvolucionesDesdeBd(filaGuardada, { seleccionarIdEvolucion: idEvNorm });
    } catch {
      setSeguimientoError('Error de red al guardar el seguimiento clínico.');
      setDebugPostInfo(`POST /api/evolucion-clinica -> Error de red\nPayload: ${JSON.stringify(payload, null, 2)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerarNuevoSeguimiento = () => {
    setIsModoNuevoSeguimiento(true);
    setSeguimientoCargado(false);
    setSeguimientoActivoIndex(null);
    setSeguimientoError('');
    setSeguimientoSuccess('');
    const sug = siguienteIdPost || siguienteCodigoEvolucionConsecutivo(seguimientosBd);
    setFormData({
      idEvolucion: sug,
      fechaHora: '',
      medico: currentUser ? `${currentUser.name} ${currentUser.lastname}` : '',
      areaProcedencia: currentUser?.area || '',
      tipoAtencion: 'Consulta',
      subjetivo: '',
      objetivo: '',
      evaluacion: '',
      plan: '',
      observaciones: '',
    });
  };

  const handleSeleccionarSeguimiento = (index: number) => {
    const item = seguimientosBd[index];
    if (!item) return;
    setSeguimientoActivoIndex(index);
    setIsModoNuevoSeguimiento(false);
    setSeguimientoCargado(true);
    setSeguimientoError('');
    setSeguimientoSuccess('');
    setIsModoEditarFecha(false);
    setFechaEdicion('');
    cargarItemEnFormulario(item);
  };

  const seguimientoActivo =
    seguimientoActivoIndex !== null ? seguimientosBd[seguimientoActivoIndex] : null;
  const medicoActual = `${currentUser?.name ?? ''} ${currentUser?.lastname ?? ''}`.trim();
  const medicoSeguimiento = String(
    seguimientoActivo?.medico_id || seguimientoActivo?.medico || ''
  ).trim();
  const esAdmin = ['administracion', 'administrador', 'admin'].includes(
    normalizarNombre(currentUser?.area || '')
  );
  const puedeEditarFecha =
    !!seguimientoActivo &&
    (esAdmin ||
      (!!medicoActual && normalizarNombre(medicoActual) === normalizarNombre(medicoSeguimiento)));

  const handleIniciarEdicionFecha = () => {
    if (!seguimientoActivo || !puedeEditarFecha) return;
    setFechaEdicion(parseFechaLocal(seguimientoActivo.fecha_hora) || formData.fechaHora);
    setIsModoEditarFecha(true);
    setSeguimientoError('');
    setSeguimientoSuccess('');
  };

  const handleGuardarFechaEditada = async () => {
    if (!seguimientoActivo || !puedeEditarFecha || !fechaEdicion.trim()) return;
    setIsSavingFecha(true);
    setSeguimientoError('');
    setSeguimientoSuccess('');

    const fecha_hora = fechaHoraParaBackend(fechaEdicion);
    const idDoc = String(seguimientoActivo.id ?? '').trim();
    const id_evolucion =
      normalizarCodigoEvolucion(seguimientoActivo.id_evolucion) ??
      normalizarCodigoEvolucion(String(seguimientoActivo.id ?? '')) ??
      '';
    const id_evolucion_post = idEvolucionParaPost(id_evolucion);
    const payload = {
      id: idDoc || undefined,
      _id: idDoc || undefined,
      id_evolucion: id_evolucion_post || seguimientoActivo.id_evolucion || '',
      codigo_historia: seguimientoActivo.codigo_historia || historia?.codigo || '',
      dni_paciente: seguimientoActivo.dni_paciente || historia?.dni?.trim() || '',
      fecha_hora,
      fechaHora: fecha_hora,
      medico_id: seguimientoActivo.medico_id || seguimientoActivo.medico || '',
      area_procedencia: seguimientoActivo.area_procedencia || seguimientoActivo.areaProcedencia || '',
      tipo_atencion: seguimientoActivo.tipo_atencion || seguimientoActivo.tipoAtencion || '',
      sintomas: seguimientoActivo.sintomas || seguimientoActivo.subjetivo || '',
      hallazgos: seguimientoActivo.hallazgos || seguimientoActivo.objetivo || '',
      diagnostico: seguimientoActivo.diagnostico || seguimientoActivo.evaluacion || '',
      tratamiento: seguimientoActivo.tratamiento || seguimientoActivo.plan || '',
      observaciones: seguimientoActivo.observaciones || '',
    };

    const normalizarFechaComparable = (raw: string): string => {
      const s = String(raw || '').trim();
      if (!s) return '';
      // Preferir extracción textual para evitar desfases por zona horaria.
      const m = s.match(/(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
      if (m) return `${m[1]}T${m[2]}`;
      const d = new Date(s);
      if (Number.isNaN(d.getTime())) return s.slice(0, 16);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };

    const verificarFechaPersistidaEnBd = async (): Promise<boolean> => {
      const dni = (payload.dni_paciente || '').trim();
      if (!dni || !id_evolucion) return false;
      const objetivoNorm = normalizarFechaComparable(fecha_hora);
      const urls = [
        `/api/evolucion-clinica/dni/${encodeURIComponent(dni)}`,
        `${getBackendEvolucionBase().replace(/\/+$/g, '')}/dni/${encodeURIComponent(dni)}`,
      ];
      for (const url of urls) {
        try {
          const res = await fetch(url, { method: 'GET', cache: 'no-store' });
          if (!res.ok) continue;
          const data = await res.json().catch(() => []);
          const parsed = parsearListaEvolucionApi(data);
          const coincide = parsed.some((it) => {
            const ev =
              normalizarCodigoEvolucion(it.id_evolucion) ??
              normalizarCodigoEvolucion(String(it.id ?? ''));
            const fhNorm = normalizarFechaComparable(String(it.fecha_hora ?? '').trim());
            return ev === id_evolucion && fhNorm === objetivoNorm;
          });
          if (coincide) return true;
        } catch {
          // probar siguiente URL
        }
      }
      return false;
    };

    const baseApi = '/api/evolucion-clinica';
    const baseBackend = getBackendEvolucionBase().replace(/\/+$/g, '');
    const postCandidates = [baseApi, baseBackend];

    let ok = false;
    let lastInfo = '';
    let lastBody: unknown = {};
    for (const ep of postCandidates) {
      try {
        // El backend actual persiste por POST; reusamos id_evolucion para "actualizar".
        const res = await fetch(ep, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = await res.json().catch(() => ({}));
        lastInfo = `POST ${ep} -> ${res.status}`;
        lastBody = body;
        if (res.ok) {
          ok = true;
          break;
        }
      } catch {
        lastInfo = `POST ${ep} -> network-error`;
      }
    }

    if (!ok) {
      setDebugPostInfo(
        `Edición fecha -> ${lastInfo}\nPayload: ${JSON.stringify(payload, null, 2)}\nRespuesta: ${JSON.stringify(lastBody, null, 2)}`
      );
      setSeguimientoError('No se pudo actualizar la fecha del seguimiento en el servidor.');
      setIsSavingFecha(false);
      return;
    }

    const fechaRespuestaNorm = normalizarFechaComparable(
      String((lastBody as Record<string, unknown>)?.fecha_hora ?? (lastBody as Record<string, unknown>)?.fechaHora ?? '')
    );
    const fechaObjetivoNorm = normalizarFechaComparable(fecha_hora);
    const persistido = (fechaRespuestaNorm !== '' && fechaRespuestaNorm === fechaObjetivoNorm)
      || await verificarFechaPersistidaEnBd();
    if (!persistido) {
      setDebugPostInfo(
        `${lastInfo}\nPayload: ${JSON.stringify(payload, null, 2)}\nRespuesta: ${JSON.stringify(lastBody, null, 2)}\n\nVerificación: la BD no devolvió la fecha editada para ${id_evolucion}.`
      );
      setSeguimientoError(
        'La API respondió, pero la fecha no quedó persistida en la BD. Se necesita endpoint de actualización real en backend.'
      );
      await cargarEvolucionesDesdeBd(undefined, { seleccionarIdEvolucion: id_evolucion });
      setIsSavingFecha(false);
      return;
    }

    setFormData((prev) => ({ ...prev, fechaHora: fechaEdicion }));
    setSeguimientosBd((prev) => {
      const updated = prev.map((it, idx) => (idx === seguimientoActivoIndex ? { ...it, fecha_hora } : it));
      return renumerarEvolucionesCorrelativoUi(colapsarPorCodigoEvolucion(updated));
    });
    setSeguimientoSuccess('Fecha actualizada correctamente en BD.');
    setIsModoEditarFecha(false);
    await cargarEvolucionesDesdeBd(
      {
        ...seguimientoActivo,
        id_evolucion: id_evolucion || seguimientoActivo.id_evolucion,
        fecha_hora,
      },
      { seleccionarIdEvolucion: id_evolucion }
    );
    setIsSavingFecha(false);
  };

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
          <h1 className="text-2xl font-bold text-gray-800">Seguimiento Clínico / Evolución</h1>
          <p className="text-sm text-gray-500 mt-1">
            Paciente: <span className="font-semibold text-gray-700">{historia.paciente}</span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

        {/* I. DATOS DEL PACIENTE (INFO BOX) */}
        <div className="bg-gradient-to-r from-emerald-50 to-green-50 px-6 py-5 border-b border-green-100/50">
          <h3 className="text-xs font-bold text-green-900 uppercase tracking-widest mb-4">I. Información de Referencia</h3>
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
              <label className="block text-xs font-semibold text-green-800 uppercase tracking-wider mb-1">DNI del Paciente</label>
              <input
                type="text"
                value={historia.dni || 'No registrado'}
                readOnly
                className="bg-white/80 text-gray-700 px-3 py-2 rounded-lg text-sm border-gray-200 border font-mono font-bold w-full cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-800 uppercase tracking-wider mb-1">
                ID de Evolución (correlativo)
              </label>
              <input
                type="text"
                value={
                  isModoNuevoSeguimiento
                    ? idEvolucionParaUi(formData.idEvolucion) || idEvolucionParaUi(siguienteCodigoEvolucionConsecutivo(seguimientosBd))
                    : codigoEvolucionSeleccionLectura || '—'
                }
                readOnly
                className="bg-green-100/50 text-green-700 px-3 py-2 rounded-lg text-sm border-green-200 border font-mono font-bold w-full cursor-not-allowed"
              />
              {isModoNuevoSeguimiento && (
                <p className="text-[11px] text-green-800 mt-1 leading-snug">
                  El siguiente correlativo disponible respecto al listado (BD):{' '}
                  <span className="font-mono font-semibold">
                    {idEvolucionParaUi(siguienteCodigoEvolucionConsecutivo(seguimientosBd))}
                  </span>
                  . Es el que se envía en el POST al guardar.
                </p>
              )}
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
                ? 'Buscando seguimiento clínico existente por DNI...'
                : seguimientoError || seguimientoSuccess}
            </div>
          )}

          {debugPostInfo && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
              <p className="text-xs font-semibold text-gray-700 mb-2">Diagnóstico de guardado (POST)</p>
              <pre className="text-xs text-gray-700 whitespace-pre-wrap break-words">{debugPostInfo}</pre>
            </div>
          )}

          <section className="rounded-xl border border-green-100 bg-green-50/40 px-4 py-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-800">
                  Seguimientos registrados (BD){seguimientosBd.length > 0 ? ` · ${seguimientosBd.length}` : ''}
                </h3>
                <p className="text-xs text-gray-600 mt-1">
                  Elige una evolución para ver el detalle en solo lectura (formulario bloqueado). Los códigos se muestran <strong>consecutivos</strong> en formato <strong>EV-0001</strong>, <strong>EV-0002</strong>, <strong>EV-0003</strong>… y se ordenan por el <strong>número de evolución</strong>. Al agregar, el POST usa el siguiente en la serie.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerarNuevoSeguimiento}
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-green-600 bg-white px-5 py-2.5 text-sm font-bold text-green-700 shadow-sm transition-colors hover:bg-green-600 hover:text-white"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Agregar seguimiento
              </button>
            </div>

            {seguimientosBd.length > 0 ? (
              <>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 max-w-2xl">
                  <label htmlFor="ev-seleccion-seguimiento" className="text-sm font-semibold text-gray-700 shrink-0">
                    Evolución (EV)
                  </label>
                  <select
                    id="ev-seleccion-seguimiento"
                    value={isModoNuevoSeguimiento ? '__nuevo__' : String(seguimientoActivoIndex ?? 0)}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === '__nuevo__') {
                        handleGenerarNuevoSeguimiento();
                        return;
                      }
                      handleSeleccionarSeguimiento(Number(v));
                    }}
                    className="w-full min-w-0 flex-1 appearance-none rounded-xl border border-gray-200 bg-white py-2.5 pl-3 pr-10 text-sm font-mono font-semibold text-green-800 shadow-sm cursor-pointer bg-[length:1.25rem] bg-[right_0.65rem_center] bg-no-repeat focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/25"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2315803d'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`,
                    }}
                  >
                    <option value="__nuevo__">
                      — Nueva evolución ({isModoNuevoSeguimiento ? (idEvolucionParaUi(formData.idEvolucion) || idEvolucionParaUi(siguienteIdPost)) : idEvolucionParaUi(siguienteIdPost)}) —
                    </option>
                    {seguimientosBd.map((seg, index) => {
                      const codigo =
                        idEvolucionParaUi(seg.id_evolucion) ||
                        idEvolucionParaUi(String(seg.id ?? '')) ||
                        `(sin código · ${index + 1})`;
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
                      const label = fechaOpt ? `${codigo} · ${fechaOpt}` : codigo;
                      return (
                        <option
                          key={`ev-opt-${codigo}-${String(seg.id ?? '')}-${seg.fecha_hora ?? ''}-${index}`}
                          value={index}
                        >
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {seguimientoActivoIndex !== null && seguimientosBd[seguimientoActivoIndex] ? (
                  <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Resumen del seguimiento (BD)</p>
                      {puedeEditarFecha && !isModoNuevoSeguimiento && (
                        <button
                          type="button"
                          onClick={handleIniciarEdicionFecha}
                          className="rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          Editar fecha
                        </button>
                      )}
                    </div>
                    {!puedeEditarFecha && !!seguimientoActivo && !isModoNuevoSeguimiento && (
                      <p className="text-xs text-amber-700">
                        Solo el médico creador o un administrador puede editar la fecha.
                      </p>
                    )}
                    {isModoEditarFecha && puedeEditarFecha && (
                      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                        <label className="block text-xs font-semibold text-blue-900 mb-1">Nueva fecha y hora</label>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="datetime-local"
                            value={fechaEdicion}
                            onChange={(e) => setFechaEdicion(e.target.value)}
                            className="text-sm rounded-lg border-gray-300 py-2 px-3"
                          />
                          <button
                            type="button"
                            onClick={handleGuardarFechaEditada}
                            disabled={isSavingFecha || !fechaEdicion.trim()}
                            className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                          >
                            {isSavingFecha ? 'Guardando...' : 'Guardar fecha'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsModoEditarFecha(false)}
                            disabled={isSavingFecha}
                            className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-700">
                      <p>
                        <span className="font-semibold">Código:</span>{' '}
                        {seguimientoActivoIndex !== null
                          ? idEvolucionParaUi(seguimientosBd[seguimientoActivoIndex]?.id_evolucion) ||
                            idEvolucionParaUi(String(seguimientosBd[seguimientoActivoIndex]?.id ?? '')) ||
                            '—'
                          : '-'}
                      </p>
                      <p><span className="font-semibold">Fecha:</span> {seguimientosBd[seguimientoActivoIndex]?.fecha_hora || '-'}</p>
                      <p><span className="font-semibold">Médico:</span> {seguimientosBd[seguimientoActivoIndex]?.medico_id || seguimientosBd[seguimientoActivoIndex]?.medico || '-'}</p>
                      <p><span className="font-semibold">Tipo:</span> {seguimientosBd[seguimientoActivoIndex]?.tipo_atencion || seguimientosBd[seguimientoActivoIndex]?.tipoAtencion || '-'}</p>
                      <p className="md:col-span-2"><span className="font-semibold">Área:</span> {seguimientosBd[seguimientoActivoIndex]?.area_procedencia || seguimientosBd[seguimientoActivoIndex]?.areaProcedencia || '-'}</p>
                      <p className="md:col-span-2"><span className="font-semibold">Síntomas:</span> {seguimientosBd[seguimientoActivoIndex]?.sintomas || seguimientosBd[seguimientoActivoIndex]?.subjetivo || '-'}</p>
                      <p className="md:col-span-2"><span className="font-semibold">Hallazgos:</span> {seguimientosBd[seguimientoActivoIndex]?.hallazgos || seguimientosBd[seguimientoActivoIndex]?.objetivo || '-'}</p>
                      <p className="md:col-span-2"><span className="font-semibold">Diagnóstico:</span> {seguimientosBd[seguimientoActivoIndex]?.diagnostico || seguimientosBd[seguimientoActivoIndex]?.evaluacion || '-'}</p>
                      <p className="md:col-span-2"><span className="font-semibold">Tratamiento:</span> {seguimientosBd[seguimientoActivoIndex]?.tratamiento || seguimientosBd[seguimientoActivoIndex]?.plan || '-'}</p>
                      <p className="md:col-span-2"><span className="font-semibold">Observaciones:</span> {seguimientosBd[seguimientoActivoIndex]?.observaciones || '-'}</p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
                    Elige una evolución en el desplegable para ver el detalle completo.
                  </div>
                )}
              </>
            ) : (
              !isLoadingSeguimiento && (
                <p className="mt-3 text-sm text-gray-600">
                  No hay evoluciones guardadas para este DNI. Pulsa <strong>Agregar seguimiento</strong> para crear la primera (EV-…0001).
                </p>
              )
            )}
          </section>

          {seguimientoCargado && !isModoNuevoSeguimiento && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Estás viendo una evolución ya registrada: los campos del formulario están bloqueados con la misma información. Para cargar una EV nueva, pulsa <strong>Agregar seguimiento</strong> arriba.
            </div>
          )}

          {isModoNuevoSeguimiento && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              Modo <strong>nueva evolución</strong>: el <strong>ID correlativo</strong> del encabezado es el siguiente libre respecto a las EV ya listadas; completa el formulario y guarda para registrarla con el POST.
            </div>
          )}

          {/* SECCIÓN: DATOS DE LA ATENCIÓN */}
          <section>
            <h3 className="text-sm font-semibold text-gray-800 border-b pb-2 mb-4">II. Detalles de la Atención</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

              <div className="col-span-1 md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Fecha y Hora</label>
                <input required disabled={seguimientoCargado && !isModoNuevoSeguimiento} type="datetime-local" name="fechaHora" value={formData.fechaHora} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" />
              </div>

              <div className="col-span-1 md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Médico Responsable</label>
                <input required disabled={seguimientoCargado && !isModoNuevoSeguimiento} type="text" name="medico" value={formData.medico} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" />
              </div>

              <div className="col-span-1 md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Área de Procedencia del Dr.</label>
                <input required disabled={seguimientoCargado && !isModoNuevoSeguimiento} type="text" name="areaProcedencia" value={formData.areaProcedencia} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" placeholder="Ej: Neurologia, Pediatria, Medicina Fisica..." />
              </div>

              <div className="col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Atención</label>
                <select disabled={seguimientoCargado && !isModoNuevoSeguimiento} name="tipoAtencion" value={formData.tipoAtencion} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500">
                  <option value="" disabled>Seleccione tipo</option>
                  <option value="Consulta">Consulta</option>
                  <option value="Emergencia">Emergencia</option>
                  <option value="Control">Control</option>
                  <option value="Revaluación">Revaluación</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>

            </div>
          </section>

          {/* SECCIÓN: REPORTE DE EVOLUCIÓN (Términos Amigables) */}
          <section>
            <h3 className="text-sm font-semibold text-gray-800 border-b pb-2 mb-4">III. Seguimiento Clínico</h3>
            <div className="space-y-5">

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Síntomas</label>
                <textarea required disabled={seguimientoCargado && !isModoNuevoSeguimiento} name="subjetivo" value={formData.subjetivo} onChange={handleChange} rows={3} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" placeholder="¿Qué refiere el paciente? Molestias, dolores, tiempo de evolución..."></textarea>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Examen / Hallazgos del examen</label>
                <textarea required disabled={seguimientoCargado && !isModoNuevoSeguimiento} name="objetivo" value={formData.objetivo} onChange={handleChange} rows={3} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" placeholder="¿Qué detectó en la evaluación física? Signos, palpación, auscultación..."></textarea>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Diagnóstico / Análisis Médico</label>
                <textarea required disabled={seguimientoCargado && !isModoNuevoSeguimiento} name="evaluacion" value={formData.evaluacion} onChange={handleChange} rows={3} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" placeholder="Su conclusión clínica y análisis del caso..."></textarea>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Tratamiento</label>
                <textarea required disabled={seguimientoCargado && !isModoNuevoSeguimiento} name="plan" value={formData.plan} onChange={handleChange} rows={3} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" placeholder="Indicaciones, medicamentos, dosis, exámenes solicitados o derivaciones..."></textarea>
              </div>

            </div>
          </section>

          {/* SECCIÓN: NOTAS */}
          <section>
            <h3 className="text-sm font-semibold text-gray-800 border-b pb-2 mb-4">IV. Observaciones Adicionales</h3>
            <textarea disabled={seguimientoCargado && !isModoNuevoSeguimiento} name="observaciones" value={formData.observaciones} onChange={handleChange} rows={2} className="w-full text-sm rounded-xl border-gray-200 py-2.5 px-3 focus:ring-green-500 focus:border-green-500 bg-gray-50/50 disabled:bg-gray-100 disabled:text-gray-500" placeholder="(Opcional) Comentarios extras sobre la visita..."></textarea>
          </section>

        </div>

        {/* Actions Footer */}
        <div className="px-6 py-5 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-3 rounded-b-2xl">
          <Link href="/dashboard/historias-clinicas" className="px-5 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors shadow-sm">
            Cancelar
          </Link>
          {!isModoNuevoSeguimiento && (
            <button
              type="button"
              onClick={handleGenerarNuevoSeguimiento}
              className="px-6 py-2.5 bg-white border border-green-600 text-green-700 rounded-xl text-sm font-semibold hover:bg-green-50 transition-colors shadow-sm"
            >
              Agregar seguimiento
            </button>
          )}
          <button type="submit" disabled={(seguimientoCargado && !isModoNuevoSeguimiento) || isSaving} className="px-6 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed">
            {isSaving ? 'Guardando...' : 'Guardar seguimiento'}
          </button>
        </div>
      </form>
    </div>
  );
}