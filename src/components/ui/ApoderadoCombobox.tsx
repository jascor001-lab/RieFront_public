'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useCatalogoApoderado } from '@/hooks/useCatalogoApoderado';
import {
  etiquetaApoderado,
  filtrarApoderadosCatalogo,
  type ApoderadoCatalogoItem,
} from '@/lib/catalogoApoderado';
import { normalizarVinculo } from '@/lib/contactoApi';

export type ApoderadoContactoMeta = {
  contactoId?: string;
  tipoDocumentoId?: number;
  nroDoc?: string;
};

type Props = {
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  nombre: string;
  parentesco: string;
  onNombreChange: (nombre: string) => void;
  onParentescoChange: (parentesco: string) => void;
  onApoderadoSeleccionado?: (item: ApoderadoCatalogoItem) => void;
  onContactoMetaChange?: (meta: ApoderadoContactoMeta) => void;
  items?: ApoderadoCatalogoItem[];
  cargando?: boolean;
};

const inputBase =
  'w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-gray-50/50 focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500';

function clave(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function metaDesdeItem(item: ApoderadoCatalogoItem): ApoderadoContactoMeta {
  return {
    ...(item.contactoId ? { contactoId: item.contactoId } : {}),
    ...(item.tipoDocumentoId ? { tipoDocumentoId: item.tipoDocumentoId } : {}),
    ...(item.nroDoc ? { nroDoc: item.nroDoc } : {}),
  };
}

export function ApoderadoCombobox({
  label = 'Nombre del apoderado',
  required = false,
  disabled = false,
  className = '',
  inputClassName,
  nombre,
  parentesco,
  onNombreChange,
  onParentescoChange,
  onApoderadoSeleccionado,
  onContactoMetaChange,
  items: itemsProp,
  cargando: cargandoProp,
}: Props) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const catalogo = useCatalogoApoderado();
  const items = itemsProp ?? catalogo.items;
  const cargando = cargandoProp ?? catalogo.cargando;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(() => {
    const k = clave(nombre);
    if (!k) return null;
    return items.find((a) => clave(a.nombre) === k) ?? null;
  }, [items, nombre]);

  useEffect(() => {
    if (!open) setQuery(nombre);
  }, [open, nombre]);

  const filtered = useMemo(() => filtrarApoderadosCatalogo(items, query), [items, query]);

  const queryTrim = query.trim();
  const puedeAgregarNuevo =
    queryTrim.length >= 2 && !items.some((a) => clave(a.nombre) === clave(queryTrim));

  const aplicar = (item: ApoderadoCatalogoItem) => {
    const vinculo = normalizarVinculo(item.vinculo ?? item.parentesco);
    onNombreChange(item.nombre);
    onParentescoChange(vinculo);
    onApoderadoSeleccionado?.({ ...item, parentesco: vinculo, vinculo });
    onContactoMetaChange?.(metaDesdeItem(item));
    setQuery(item.nombre);
    setOpen(false);
  };

  const usarApoderadoNuevo = () => {
    if (!queryTrim) return;
    const nuevo: ApoderadoCatalogoItem = {
      id: clave(queryTrim),
      nombre: queryTrim,
      parentesco: parentesco.trim(),
      origen: 'expediente',
    };
    onNombreChange(nuevo.nombre);
    onApoderadoSeleccionado?.(nuevo);
    onContactoMetaChange?.({});
    setQuery(nuevo.nombre);
    setOpen(false);
  };

  const limpiar = () => {
    onNombreChange('');
    onParentescoChange('');
    onContactoMetaChange?.({});
    setQuery('');
    setOpen(false);
  };

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const display = open ? query : nombre;

  return (
    <div ref={containerRef} className={className}>
      {label ? (
        <label className="block text-sm font-semibold text-gray-700 mb-1">
          {label}
          {required ? ' *' : ''}
        </label>
      ) : null}
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={display}
          disabled={disabled || cargando}
          placeholder={cargando ? 'Cargando apoderados…' : 'Buscar o escribir nombre…'}
          className={inputClassName ?? inputBase}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            onNombreChange(e.target.value);
            if (!e.target.value.trim()) onParentescoChange('');
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              return;
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              if (filtered[0]) aplicar(filtered[0]);
              else if (puedeAgregarNuevo) usarApoderadoNuevo();
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled || cargando}
          onClick={() => setOpen((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 disabled:opacity-40"
          aria-label="Abrir lista de apoderados"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {open && !cargando ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-[200] mt-1 w-full max-h-52 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg py-1 text-sm"
          >
            {nombre.trim() ? (
              <li>
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 text-gray-500 hover:bg-gray-50 italic"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    limpiar();
                  }}
                >
                  — Sin apoderado —
                </button>
              </li>
            ) : null}

            {puedeAgregarNuevo ? (
              <li>
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 text-green-800 bg-green-50 hover:bg-green-100 font-medium border-b border-green-100"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    usarApoderadoNuevo();
                  }}
                >
                  Usar «{queryTrim}» (elija parentesco al lado)
                </button>
              </li>
            ) : null}

            {filtered.length === 0 && !puedeAgregarNuevo ? (
              <li className="px-3 py-2 text-gray-400">
                {items.length === 0
                  ? 'Sin apoderados en el sistema. Escriba el nombre y elija parentesco.'
                  : 'Sin coincidencias.'}
              </li>
            ) : null}

            {filtered.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected?.id === a.id}
                  className={`w-full text-left px-3 py-2 hover:bg-green-50 ${
                    selected?.id === a.id ? 'bg-green-50 text-green-800 font-medium' : 'text-gray-700'
                  }`}
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    aplicar(a);
                  }}
                >
                  {etiquetaApoderado(a)}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <p className="text-[11px] text-gray-500 mt-1">
        Elija del sistema o escriba uno nuevo; el parentesco se elige en el combo de al lado.
      </p>
    </div>
  );
}
