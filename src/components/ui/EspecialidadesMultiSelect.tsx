'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { filtrarEspecialidades, type EspecialidadItem } from '@/lib/especialidadApi';

type Props = {
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
  items: EspecialidadItem[];
  cargando?: boolean;
  errorCatalogo?: string;
  valueIds: string[];
  onChange: (ids: string[], seleccionadas: EspecialidadItem[]) => void;
};

const inputBase =
  'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500';

export function EspecialidadesMultiSelect({
  label = 'Especialidades',
  required,
  disabled,
  className,
  inputClassName,
  placeholder,
  items,
  cargando,
  errorCatalogo,
  valueIds,
  onChange,
}: Props) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const seleccionadas = useMemo(
    () =>
      valueIds
        .map((id) => items.find((e) => e.id === id))
        .filter((e): e is EspecialidadItem => !!e),
    [valueIds, items]
  );

  const disponibles = useMemo(
    () => items.filter((e) => !valueIds.includes(e.id)),
    [items, valueIds]
  );

  const filtered = useMemo(
    () => filtrarEspecialidades(disponibles, query),
    [disponibles, query]
  );

  const agregar = (item: EspecialidadItem) => {
    if (valueIds.includes(item.id)) return;
    const nextIds = [...valueIds, item.id];
    onChange(nextIds, [...seleccionadas, item]);
    setQuery('');
    setOpen(false);
  };

  const quitar = (id: string) => {
    const nextIds = valueIds.filter((x) => x !== id);
    onChange(
      nextIds,
      seleccionadas.filter((e) => e.id !== id)
    );
  };

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (!containerRef.current?.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <div ref={containerRef} className={className ?? 'block space-y-2 md:col-span-2 lg:col-span-3'}>
      <span className="text-xs font-semibold text-gray-600">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>

      {seleccionadas.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {seleccionadas.map((e) => (
            <li
              key={e.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-3 py-1 text-sm text-green-900"
            >
              <span className="font-mono text-[10px] text-green-700">ID {e.id}</span>
              <span>{e.nombre}</span>
              <button
                type="button"
                disabled={disabled || cargando}
                onClick={() => quitar(e.id)}
                className="ml-0.5 rounded-full p-0.5 text-green-700 hover:bg-green-100 disabled:opacity-40"
                aria-label={`Quitar ${e.nombre}`}
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-gray-500">Seleccione al menos una especialidad del catálogo.</p>
      )}

      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          value={query}
          disabled={disabled || cargando || disponibles.length === 0}
          placeholder={
            cargando
              ? 'Cargando especialidades…'
              : (placeholder ?? 'Buscar para agregar especialidad…')
          }
          className={inputClassName ?? inputBase}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              return;
            }
            if (e.key === 'Enter' && filtered[0]) {
              e.preventDefault();
              agregar(filtered[0]);
            }
          }}
        />
        {open && !cargando && filtered.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-[200] mt-1 w-full max-h-48 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg py-1 text-sm"
          >
            {filtered.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="w-full text-left px-3 py-2 hover:bg-green-50 text-gray-700"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    agregar(e);
                  }}
                >
                  <span className="font-mono text-[10px] text-gray-500 mr-2">ID {e.id}</span>
                  <span>{e.nombre}</span>
                  <span className="ml-2 text-[10px] text-gray-400 uppercase">{e.codigo}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {open && !cargando && query && filtered.length === 0 && (
          <p className="absolute z-[200] mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-400 shadow-lg">
            Sin coincidencias o ya está seleccionada.
          </p>
        )}
      </div>

      {errorCatalogo ? (
        <p className="text-[11px] text-amber-700">{errorCatalogo}</p>
      ) : null}
      {!cargando && items.length > 0 ? (
        <p className="text-[11px] text-gray-500">
          {seleccionadas.length} seleccionada(s) · {disponibles.length} disponible(s) en catálogo.
          {valueIds.length > 0 ? (
            <span className="block font-mono text-[10px] mt-0.5">
              especialidades: [{valueIds.join(', ')}]
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
