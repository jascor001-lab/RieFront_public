'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ICD_MIN_QUERY, useIcdSearch } from '@/hooks/useIcdSearch';
import {
  buscarIcdPorCodigo,
  etiquetaFuenteIcd,
  type IcdCampoDestino,
  type IcdEnfermedadItem,
} from '@/lib/icdApi';

type Props = {
  valueCodigo: string;
  valueNombre?: string;
  onChange: (codigo: string, nombre: string) => void;
  destino?: IcdCampoDestino;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
};

const inputBase =
  'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500 read-only:bg-gray-100 read-only:cursor-not-allowed';

const LIST_MAX_H = 240;
const LIST_GAP = 4;

type ListPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

export function DiagnosticoCie10Combobox({
  valueCodigo,
  valueNombre = '',
  onChange,
  destino = 'consulta',
  label = 'Diagnóstico CIE-11',
  required = false,
  disabled = false,
  readOnly = false,
  className,
  inputClassName,
  placeholder = 'Buscar enfermedad por nombre o código…',
}: Props) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [listPos, setListPos] = useState<ListPosition | null>(null);
  const [nombreLocal, setNombreLocal] = useState(valueNombre.trim());
  const [resolviendoNombre, setResolviendoNombre] = useState(false);

  const {
    query,
    setQuery,
    items,
    meta,
    cargando,
    cargandoMas,
    error,
    buscado,
    buscar,
    cargarMas,
    reset: resetBusqueda,
    hayMas,
  } = useIcdSearch();

  const bloqueado = disabled || readOnly;
  const codigo = valueCodigo.trim();
  const nombre = nombreLocal || valueNombre.trim();
  const tieneSeleccion = !!codigo;
  const fuenteTexto = etiquetaFuenteIcd(destino);

  useEffect(() => {
    setNombreLocal(valueNombre.trim());
  }, [valueNombre]);

  useEffect(() => {
    if (!codigo) {
      setNombreLocal('');
      return;
    }
    if (nombre) return;

    let cancelled = false;
    setResolviendoNombre(true);
    void buscarIcdPorCodigo(codigo)
      .then((item) => {
        if (!cancelled && item?.nombre) {
          setNombreLocal(item.nombre);
          onChange(codigo, item.nombre);
        }
      })
      .finally(() => {
        if (!cancelled) setResolviendoNombre(false);
      });
    return () => {
      cancelled = true;
    };
    // Solo resuelve nombre en BD cuando hay código sin etiqueta OMS.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigo, nombre]);

  const pick = (item: IcdEnfermedadItem) => {
    setNombreLocal(item.nombre);
    onChange(item.codigo, item.nombre);
    resetBusqueda();
    setOpen(false);
  };

  const limpiar = () => {
    setNombreLocal('');
    onChange('', '');
    resetBusqueda();
    setOpen(false);
  };

  const ejecutarBusquedaManual = () => {
    if (bloqueado) return;
    setOpen(true);
    buscar();
  };

  const updateListPosition = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - LIST_GAP;
    const spaceAbove = rect.top - LIST_GAP;
    const openUp = spaceBelow < 160 && spaceAbove > spaceBelow;
    const maxHeight = Math.min(
      LIST_MAX_H,
      Math.max(120, openUp ? spaceAbove : spaceBelow)
    );
    const top = openUp
      ? Math.max(LIST_GAP, rect.top - maxHeight - LIST_GAP)
      : rect.bottom + LIST_GAP;
    setListPos({
      top,
      left: rect.left,
      width: rect.width,
      maxHeight,
    });
  }, []);

  useEffect(() => {
    if (!open) {
      setListPos(null);
      return;
    }
    updateListPosition();
    const onScrollOrResize = () => updateListPosition();
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, updateListPosition, items.length, cargando, buscado]);

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      const target = ev.target as Node;
      if (containerRef.current?.contains(target)) return;
      const portalList = document.getElementById(listId);
      if (portalList?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [listId]);

  const listContent = (
    <>
      {query.trim().length < ICD_MIN_QUERY && (
        <li className="px-3 py-2 text-gray-500">
          Escriba al menos {ICD_MIN_QUERY} caracteres y pulse la lupa. El diagnóstico actual no se
          pierde.
        </li>
      )}
      {query.trim().length >= ICD_MIN_QUERY && !buscado && !cargando && (
        <li className="px-3 py-2 text-green-700 bg-green-50/80">
          Pulse la lupa para buscar en el catálogo OMS.
        </li>
      )}
      {cargando && <li className="px-3 py-2 text-gray-500">Buscando en catálogo OMS…</li>}
      {error && <li className="px-3 py-2 text-red-600">{error}</li>}
      {buscado &&
        !cargando &&
        !error &&
        query.trim().length >= ICD_MIN_QUERY &&
        items.length === 0 && (
          <li className="px-3 py-2 text-gray-400">Sin resultados para esta búsqueda.</li>
        )}
      {items.map((item) => (
        <li key={`${item.id}-${item.codigo}`}>
          <button
            type="button"
            role="option"
            aria-selected={item.codigo === valueCodigo}
            className="w-full text-left px-3 py-2 hover:bg-green-50 focus:bg-green-50 focus:outline-none"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(item)}
          >
            <span className="block font-medium text-gray-900 leading-snug">{item.nombre}</span>
            <span className="block text-xs font-mono text-green-800 mt-0.5">{item.codigo}</span>
          </button>
        </li>
      ))}
      {hayMas && (
        <li className="border-t border-gray-100 px-2 py-1">
          <button
            type="button"
            disabled={cargandoMas}
            className="w-full rounded-lg py-2 text-xs font-semibold text-green-700 hover:bg-green-50 disabled:opacity-50"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => cargarMas()}
          >
            {cargandoMas
              ? 'Cargando…'
              : `Ver más (${meta?.currentPage ?? 1} / ${meta?.totalPages ?? 1})`}
          </button>
        </li>
      )}
      {meta && items.length > 0 && (
        <li className="px-3 py-1.5 text-[10px] text-green-700 border-t border-green-50 bg-green-50/50">
          Catálogo OMS · {meta.total} coincidencia{meta.total === 1 ? '' : 's'}
        </li>
      )}
    </>
  );

  return (
    <div ref={containerRef} className={className ?? 'block'}>
      {label ? (
        <label className="block text-sm font-medium text-gray-700 mb-1">
          {label}
          {required ? <span className="text-red-500"> *</span> : null}
        </label>
      ) : null}

      <p className="text-[11px] text-green-800 leading-snug mb-2">
        <span className="font-semibold">Fuente:</span> {fuenteTexto}
      </p>

      {tieneSeleccion ? (
        <div className="mb-2 rounded-lg border border-green-200 bg-green-50/90 px-3 py-2.5 text-xs text-green-900">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-green-700 mb-1">
                Diagnóstico seleccionado (se mantiene al buscar)
              </p>
              <p className="font-mono text-sm font-bold text-green-900 break-all">{codigo}</p>
              <p className="mt-1 text-sm text-green-800 leading-snug">
                {nombre || (resolviendoNombre ? 'Cargando nombre…' : '—')}
              </p>
            </div>
            {!bloqueado ? (
              <button
                type="button"
                onClick={limpiar}
                className="shrink-0 rounded-lg border border-green-300 bg-white px-2 py-1 text-[11px] font-semibold text-green-700 hover:bg-green-100"
              >
                Quitar
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="relative flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            value={query}
            disabled={bloqueado}
            placeholder={
              tieneSeleccion
                ? 'Buscar otro diagnóstico por nombre o código…'
                : placeholder
            }
            className={`${inputClassName ?? inputBase} pr-3`}
            autoComplete="off"
            onFocus={() => {
              if (!bloqueado) {
                setOpen(true);
                requestAnimationFrame(() => updateListPosition());
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
                return;
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                if (items[0] && buscado) pick(items[0]);
                else ejecutarBusquedaManual();
              }
            }}
          />

          {open &&
            !bloqueado &&
            listPos &&
            typeof document !== 'undefined' &&
            createPortal(
              <ul
                id={listId}
                role="listbox"
                style={{
                  position: 'fixed',
                  top: listPos.top,
                  left: listPos.left,
                  width: listPos.width,
                  maxHeight: listPos.maxHeight,
                  zIndex: 9999,
                }}
                className="overflow-y-auto overscroll-contain rounded-xl border border-gray-200 bg-white py-1 text-sm shadow-xl ring-1 ring-black/5"
              >
                {listContent}
              </ul>,
              document.body
            )}
        </div>

        <button
          type="button"
          disabled={bloqueado || cargando}
          onClick={ejecutarBusquedaManual}
          className="shrink-0 inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-green-600 bg-green-600 text-white shadow-sm transition-colors hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Buscar diagnóstico CIE-10 en catálogo OMS"
          title="Buscar en catálogo OMS"
        >
          {cargando ? (
            <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          ) : (
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
