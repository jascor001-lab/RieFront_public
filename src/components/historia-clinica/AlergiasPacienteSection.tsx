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
import {
  cargarAlergiasPacienteDesdeBd,
  esAlergiaPersistidaEnPaciente,
} from '@/lib/alergiaPacienteApi';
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
 * Catálogo para elegir; persistencia en GET/POST `/api/paciente/{id}/alergias`.
 * Al guardar la consulta se registran en el paciente (`POST /api/paciente/{id}/alergias`).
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
  const bloqueado = readOnly || disabled || sinAlergias;
  const pid = pacienteId.trim();

  const { items: catalogo, cargando, error, usandoDefault } = useCatalogoAlergia();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [seleccionId, setSeleccionId] = useState('');
  const [cargandoBd, setCargandoBd] = useState(false);
  const [loadError, setLoadError] = useState('');

  const { registradas, pendientes } = useMemo(() => {
    const reg: AlergiaPacienteItem[] = [];
    const pen: AlergiaPacienteItem[] = [];
    for (const a of value) {
      if (esAlergiaPersistidaEnPaciente(a)) reg.push(a);
      else pen.push(a);
    }
    return { registradas: reg, pendientes: pen };
  }, [value]);

  const idsRegistrados = useMemo(
    () => new Set(value.map((a) => a.catalogoId)),
    [value]
  );

  const puedeAgregarMas = !sinAlergias && !readOnly && !disabled;

  const opciones = useMemo(() => {
    const q = normalizarBusqueda(query);
    return catalogo.filter((item) => {
      if (esCatalogoSinAlergias(item)) return false;
      if (idsRegistrados.has(item.id)) return false;
      if (!q) return true;
      const texto = `${item.nombre} ${item.tipo} ${etiquetaTipoAlergia(item)}`.toLowerCase();
      return normalizarBusqueda(texto).includes(q);
    });
  }, [catalogo, idsRegistrados, query]);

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
    if (!pid) return;
    let cancelled = false;
    setCargandoBd(true);
    setLoadError('');
    (async () => {
      try {
        const data = await cargarAlergiasPacienteDesdeBd(pid);
        if (cancelled) return;
        onSinAlergiasChange?.(data.sinAlergias);
        onChange(data.alergias);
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
      onChange(value.filter((a) => !esCatalogoSinAlergias(a)));
    }
    setSeleccionId('');
    setQuery('');
    setOpen(false);
  };

  const agregar = () => {
    if (!seleccionado || bloqueado) return;
    const base: AlergiaPacienteItem = {
      catalogoId: seleccionado.id,
      nombre: seleccionado.nombre,
      severidad: 'Leve',
      estadoClinico: 'Activa',
      observaciones: seleccionado.descripcion || '',
    };
    onChange([...value, base]);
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

  const eliminar = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  const listaVisible = sinAlergias
    ? value.filter(esCatalogoSinAlergias)
    : value.filter((a) => !esCatalogoSinAlergias(a));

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
        Las alergias registradas se cargan desde el paciente. Las nuevas se guardan al pulsar{' '}
        <strong>Guardar y ver evoluciones</strong> (junto con peso, talla y motivo).
      </p>

      {cargandoBd && pid ? (
        <p className="text-xs text-gray-600">Cargando alergias del paciente…</p>
      ) : null}
      {loadError ? (
        <p className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {loadError}
        </p>
      ) : null}

      {sinAlergias ? (
        <p className="text-sm text-emerald-800 bg-emerald-50/80 border border-emerald-100 rounded-xl px-3 py-2.5">
          Marcado: <strong>No presenta alergias</strong>. Desmarque la casilla para agregar alergias del catálogo.
        </p>
      ) : null}

      {registradas.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Alergias registradas en el paciente
          </p>
          <div className="space-y-2">
            {registradas.map((alergia) => {
              const esSinAlergias = esCatalogoSinAlergias(alergia);
              const idx = value.findIndex(
                (a) => a.registroId === alergia.registroId || a.catalogoId === alergia.catalogoId
              );
              return (
                <div
                  key={alergia.registroId ?? alergia.catalogoId}
                  className={`rounded-xl border px-4 py-3 ${
                    esSinAlergias
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200 bg-slate-50/80'
                  }`}
                >
                  <p className="font-semibold text-sm text-gray-900">{alergia.nombre}</p>
                  <p className="text-xs text-gray-600 mt-1">
                    {alergia.severidad} · {alergia.estadoClinico}
                    {alergia.observaciones ? ` · ${alergia.observaciones}` : ''}
                  </p>
                  {puedeAgregarMas && !esSinAlergias && idx >= 0 ? (
                    <button
                      type="button"
                      onClick={() => eliminar(idx)}
                      className="mt-2 text-xs text-rose-600 hover:underline"
                    >
                      Quitar de la lista de esta consulta
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : pid && !cargandoBd && !sinAlergias && pendientes.length === 0 ? (
        <p className="text-sm text-gray-500 italic">
          Este paciente aún no tiene alergias en el servidor. Agregue una desde el catálogo.
        </p>
      ) : null}

      {(sinAlergias ? listaVisible : pendientes).length > 0 ? (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            {pendientes.length > 0 && !sinAlergias ? 'Por guardar en esta consulta' : ''}
          </p>
          {(sinAlergias ? listaVisible : pendientes).map((alergia) => {
            const idx = value.findIndex((a) => a.catalogoId === alergia.catalogoId);
            const esSinAlergias = esCatalogoSinAlergias(alergia);
            return (
              <div
                key={alergia.catalogoId}
                className={`rounded-xl border p-4 shadow-sm ${
                  esSinAlergias
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-amber-200 bg-amber-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <p className="font-semibold text-gray-900">{alergia.nombre}</p>
                  {puedeAgregarMas && !esSinAlergias && idx >= 0 ? (
                    <button
                      type="button"
                      onClick={() => eliminar(idx)}
                      className="text-rose-500 hover:text-rose-700 p-1"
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
                {!esSinAlergias ? (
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
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {puedeAgregarMas ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
            Agregar alergia del catálogo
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
              onClick={agregar}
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
          Catálogo de referencia local. Las alergias elegidas se guardan en la consulta del paciente.
        </p>
      ) : null}
    </div>
  );
}
