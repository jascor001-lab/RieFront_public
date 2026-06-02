'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { AlergiaPacienteItem } from '@/lib/alergiaPacienteBd';
import {
  ESTADOS_CLINICOS_ALERGIA,
  SEVERIDADES_ALERGIA,
} from '@/lib/alergiaPacienteBd';
import { etiquetaTipoAlergia } from '@/lib/catalogoAlergiaApi';
import {
  buscarSinAlergiasEnCatalogo,
  esCatalogoSinAlergias,
  itemPacienteSinAlergias,
} from '@/lib/catalogoAlergiaSinAlergias';
import { cargarAlergiasPacienteDesdeBd } from '@/lib/alergiaPacienteApi';
import { useCatalogoAlergia } from '@/hooks/useCatalogoAlergia';

type Props = {
  pacienteId?: string;
  value: AlergiaPacienteItem[];
  onChange: (alergias: AlergiaPacienteItem[]) => void;
  sinAlergias?: boolean;
  onSinAlergiasChange?: (sinAlergias: boolean) => void;
  readOnly?: boolean;
  disabled?: boolean;
};

function normalizarBusqueda(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Solo muestra en la consulta las alergias que el usuario elige.
 * El expediente del paciente se usa como referencia para incluir, no se precarga todo.
 */
export function AlergiasPacienteSection({
  pacienteId = '',
  value,
  onChange,
  sinAlergias = false,
  onSinAlergiasChange,
  readOnly = false,
  disabled = false,
}: Props) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const bloqueado = readOnly || disabled || sinAlergias;
  const pid = pacienteId.trim();

  const { items: catalogo, cargando, error, usandoDefault } = useCatalogoAlergia();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [seleccionId, setSeleccionId] = useState('');
  const [cargandoBd, setCargandoBd] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [expedienteAlergias, setExpedienteAlergias] = useState<AlergiaPacienteItem[]>([]);
  const [expedienteSinAlergias, setExpedienteSinAlergias] = useState(false);

  const alergiasConsulta = useMemo(
    () => (sinAlergias ? value.filter(esCatalogoSinAlergias) : value.filter((a) => !esCatalogoSinAlergias(a))),
    [value, sinAlergias]
  );

  const idsEnConsulta = useMemo(
    () => new Set(value.map((a) => a.catalogoId.trim().toLowerCase())),
    [value]
  );

  const expedienteDisponibles = useMemo(
    () =>
      expedienteAlergias.filter(
        (a) => !esCatalogoSinAlergias(a) && !idsEnConsulta.has(a.catalogoId.trim().toLowerCase())
      ),
    [expedienteAlergias, idsEnConsulta]
  );

  const puedeAgregarMas = !sinAlergias && !readOnly && !disabled;

  const opciones = useMemo(() => {
    const q = normalizarBusqueda(query);
    return catalogo.filter((item) => {
      if (esCatalogoSinAlergias(item)) return false;
      if (idsEnConsulta.has(item.id.toLowerCase())) return false;
      if (!q) return true;
      const texto = `${item.nombre} ${item.tipo} ${etiquetaTipoAlergia(item)}`.toLowerCase();
      return normalizarBusqueda(texto).includes(q);
    });
  }, [catalogo, idsEnConsulta, query]);

  const seleccionado = catalogo.find((c) => c.id === seleccionId) ?? null;

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (!sinAlergias || value.some(esCatalogoSinAlergias)) return;
    onChange([itemPacienteSinAlergias(buscarSinAlergiasEnCatalogo(catalogo))]);
  }, [sinAlergias, catalogo, value, onChange]);

  useEffect(() => {
    if (!pid) {
      setExpedienteAlergias([]);
      setExpedienteSinAlergias(false);
      return;
    }
    let cancelled = false;
    setCargandoBd(true);
    setLoadError('');
    (async () => {
      try {
        const data = await cargarAlergiasPacienteDesdeBd(pid);
        if (cancelled) return;
        setExpedienteAlergias(data.alergias.filter((a) => !esCatalogoSinAlergias(a)));
        setExpedienteSinAlergias(data.sinAlergias);
        const tieneSeleccion = valueRef.current.some((a) => !esCatalogoSinAlergias(a));
        if (!tieneSeleccion && data.sinAlergias) {
          onSinAlergiasChange?.(true);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'No se pudieron cargar las alergias del paciente.'
          );
        }
      } finally {
        if (!cancelled) setCargandoBd(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recarga al cambiar paciente
  }, [pid]);

  const toggleSinAlergias = (checked: boolean) => {
    if (readOnly || disabled) return;
    if (checked) {
      onSinAlergiasChange?.(true);
      onChange([itemPacienteSinAlergias(buscarSinAlergiasEnCatalogo(catalogo))]);
    } else {
      onSinAlergiasChange?.(false);
      onChange([]);
    }
    setSeleccionId('');
    setQuery('');
    setOpen(false);
  };

  const incluirDesdeExpediente = (alergia: AlergiaPacienteItem) => {
    if (readOnly || disabled) return;
    if (idsEnConsulta.has(alergia.catalogoId.trim().toLowerCase())) return;
    if (sinAlergias) onSinAlergiasChange?.(false);
    onChange([...value.filter((a) => !esCatalogoSinAlergias(a)), { ...alergia }]);
  };

  const agregarDelCatalogo = () => {
    if (!seleccionado || bloqueado) return;
    if (esCatalogoSinAlergias(seleccionado)) return;
    const base: AlergiaPacienteItem = {
      catalogoId: seleccionado.id,
      nombre: seleccionado.nombre,
      severidad: 'Leve',
      estadoClinico: 'Activa',
      observaciones: seleccionado.descripcion || '',
    };
    if (sinAlergias) onSinAlergiasChange?.(false);
    onChange([...value.filter((a) => !esCatalogoSinAlergias(a)), base]);
    setSeleccionId('');
    setQuery('');
    setOpen(false);
  };

  const actualizarItem = (catalogoId: string, patch: Partial<AlergiaPacienteItem>) => {
    onChange(
      value.map((item) =>
        item.catalogoId === catalogoId ? { ...item, ...patch } : item
      )
    );
  };

  const eliminar = (catalogoId: string) => {
    onChange(value.filter((a) => a.catalogoId !== catalogoId));
  };

  return (
    <div
      ref={containerRef}
      className="rounded-2xl border border-rose-100 bg-rose-50/40 p-4 md:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </span>
          <h5 className="text-sm font-bold tracking-wide text-rose-700 uppercase">Alergias</h5>
        </div>
        <label
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium cursor-pointer transition-colors ${
            sinAlergias
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-white text-gray-700 hover:bg-rose-50'
          } ${readOnly || disabled ? 'cursor-not-allowed opacity-80' : ''}`}
        >
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            checked={sinAlergias}
            disabled={readOnly || disabled}
            onChange={(e) => toggleSinAlergias(e.target.checked)}
          />
          No tiene alergias
        </label>
      </div>

      <p className="text-xs text-gray-600">
        Elija las alergias que aplican a <strong>esta consulta</strong> desde el expediente o del catálogo.
        Al guardar, las nuevas se registran en el paciente.
      </p>

      {cargandoBd && pid ? (
        <p className="text-xs text-gray-600">Consultando expediente del paciente…</p>
      ) : null}
      {loadError ? (
        <p className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {loadError}
        </p>
      ) : null}

      {sinAlergias ? (
        <p className="text-sm text-emerald-800 bg-emerald-50/80 border border-emerald-100 rounded-xl px-3 py-2.5">
          Marcado: <strong>No presenta alergias</strong>. Desmarque la casilla para elegir alergias.
        </p>
      ) : null}

      {!sinAlergias && expedienteDisponibles.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            En el expediente del paciente (incluir en esta consulta)
          </p>
          <div className="flex flex-wrap gap-2">
            {expedienteDisponibles.map((alergia) => (
              <button
                key={alergia.registroId ?? alergia.catalogoId}
                type="button"
                disabled={readOnly || disabled}
                onClick={() => incluirDesdeExpediente(alergia)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-gray-800 hover:border-rose-300 hover:bg-rose-50/80 disabled:opacity-60 transition-colors"
              >
                <span className="font-medium">{alergia.nombre}</span>
                <span className="text-rose-600 text-xs font-semibold">+ Incluir</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {!sinAlergias &&
      pid &&
      !cargandoBd &&
      expedienteAlergias.length === 0 &&
      alergiasConsulta.length === 0 ? (
        <p className="text-sm text-gray-500 italic">
          Sin alergias previas en el expediente. Agregue desde el catálogo si corresponde.
        </p>
      ) : null}

      {!sinAlergias && expedienteSinAlergias && expedienteAlergias.length === 0 && alergiasConsulta.length === 0 ? (
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
          El expediente indica «sin alergias». Puede dejar la casilla marcada o agregar alergias si hubo cambios.
        </p>
      ) : null}

      {alergiasConsulta.length > 0 ? (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">
            Alergias de esta consulta ({alergiasConsulta.length})
          </p>
          {alergiasConsulta.map((alergia) => (
            <div
              key={alergia.registroId ?? alergia.catalogoId}
              className="rounded-xl border border-rose-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <p className="font-semibold text-gray-900">{alergia.nombre}</p>
                  {alergia.registroId ? (
                    <p className="text-[10px] text-slate-500 mt-0.5">Del expediente del paciente</p>
                  ) : (
                    <p className="text-[10px] text-amber-700 mt-0.5">Nueva — se guardará al registrar la consulta</p>
                  )}
                </div>
                {puedeAgregarMas ? (
                  <button
                    type="button"
                    onClick={() => eliminar(alergia.catalogoId)}
                    className="text-rose-500 hover:text-rose-700 p-1 shrink-0"
                    title="Quitar"
                    aria-label={`Quitar ${alergia.nombre}`}
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                ) : null}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[10px] font-bold text-gray-500 uppercase">Severidad</span>
                  <select
                    value={alergia.severidad}
                    disabled={readOnly || disabled}
                    onChange={(e) =>
                      actualizarItem(alergia.catalogoId, {
                        severidad: e.target.value as AlergiaPacienteItem['severidad'],
                      })
                    }
                    className="w-full rounded-lg border border-rose-100 px-2 py-2 text-sm bg-white"
                  >
                    {SEVERIDADES_ALERGIA.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] font-bold text-gray-500 uppercase">Estado clínico</span>
                  <select
                    value={alergia.estadoClinico}
                    disabled={readOnly || disabled}
                    onChange={(e) =>
                      actualizarItem(alergia.catalogoId, {
                        estadoClinico: e.target.value as AlergiaPacienteItem['estadoClinico'],
                      })
                    }
                    className="w-full rounded-lg border border-rose-100 px-2 py-2 text-sm bg-white"
                  >
                    {ESTADOS_CLINICOS_ALERGIA.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] font-bold text-gray-500 uppercase">Observaciones</span>
                  <input
                    type="text"
                    value={alergia.observaciones}
                    disabled={readOnly || disabled}
                    onChange={(e) =>
                      actualizarItem(alergia.catalogoId, { observaciones: e.target.value })
                    }
                    placeholder="Notas clínicas"
                    className="w-full rounded-lg border border-rose-100 px-2 py-2 text-sm bg-white"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      ) : !sinAlergias ? (
        <p className="text-sm text-gray-500 rounded-lg border border-dashed border-rose-200 bg-white/60 px-3 py-2.5">
          Aún no ha seleccionado alergias para esta consulta. Use <strong>+ Incluir</strong> del expediente o
          agregue del catálogo.
        </p>
      ) : null}

      {puedeAgregarMas ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
            Agregar otra alergia del catálogo
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                disabled={bloqueado || cargando}
                value={open ? query : seleccionado?.nombre ?? query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSeleccionId('');
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                placeholder={cargando ? 'Cargando catálogo…' : 'Buscar alergia en el catálogo…'}
                className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2.5 text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-200/80 disabled:bg-gray-100"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setOpen((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 p-1"
                aria-label="Abrir catálogo"
              >
                <svg
                  className={`w-5 h-5 transition-transform ${open ? 'rotate-180' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {open && !cargando ? (
                <div
                  id={listId}
                  className="absolute z-30 mt-1 w-full max-h-56 overflow-auto rounded-xl border border-rose-100 bg-white shadow-lg"
                >
                  <div className="p-2 border-b border-gray-100">
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Buscar…"
                      className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm"
                      autoFocus
                    />
                  </div>
                  {opciones.length === 0 ? (
                    <p className="px-3 py-4 text-sm text-gray-500 text-center">
                      No hay coincidencias en el catálogo.
                    </p>
                  ) : (
                    <ul className="py-1">
                      {opciones.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-rose-50 ${
                              seleccionId === item.id ? 'bg-rose-50 font-medium text-rose-800' : 'text-gray-800'
                            }`}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setSeleccionId(item.id);
                              setQuery(item.nombre);
                              setOpen(false);
                            }}
                          >
                            {item.nombre}
                            {item.tipo && item.tipo !== item.nombre ? (
                              <span className="text-gray-500 text-xs ml-1">({item.tipo})</span>
                            ) : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={agregarDelCatalogo}
              disabled={!seleccionado || bloqueado}
              className="shrink-0 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              + Agregar
            </button>
          </div>
        </div>
      ) : null}

      {error && !usandoDefault ? <p className="text-xs text-amber-800">{error}</p> : null}
      {usandoDefault ? (
        <p className="text-xs text-gray-600">
          Catálogo de referencia local. Solo las alergias que agregue aquí figurarán en esta consulta.
        </p>
      ) : null}
    </div>
  );
}
