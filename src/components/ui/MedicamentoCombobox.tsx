'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useCatalogoMedicamento } from '@/hooks/useCatalogoMedicamento';
import {
  etiquetaMedicamento,
  filtrarMedicamentosCatalogo,
  type CatalogoMedicamentoItem,
} from '@/lib/catalogoMedicamentoApi';

type Props = {
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
  valueId: string;
  onChange: (id: string, nombre: string) => void;
  items?: CatalogoMedicamentoItem[];
  cargando?: boolean;
  usarCatalogoExterno?: boolean;
  errorCatalogo?: string;
};

const inputBase =
  'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500';

export function MedicamentoCombobox({
  label = 'Medicamento',
  required = false,
  disabled = false,
  className = 'block space-y-1',
  inputClassName,
  placeholder = 'Buscar medicamento del catálogo…',
  valueId,
  onChange,
  items: itemsProp,
  cargando: cargandoProp,
  usarCatalogoExterno,
  errorCatalogo,
}: Props) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const usarExterno = usarCatalogoExterno ?? itemsProp != null;
  const catalogoHook = useCatalogoMedicamento();
  const items = itemsProp ?? catalogoHook.items;
  const cargando = cargandoProp ?? catalogoHook.cargando;

  const selected = useMemo(
    () => (valueId ? items.find((m) => m.id === valueId) ?? null : null),
    [items, valueId]
  );

  useEffect(() => {
    if (!open) {
      setQuery(selected ? etiquetaMedicamento(selected) : '');
    }
  }, [open, selected]);

  const filtered = useMemo(() => filtrarMedicamentosCatalogo(items, query), [items, query]);

  const pick = (item: CatalogoMedicamentoItem) => {
    onChange(item.id, item.nombre);
    setQuery(etiquetaMedicamento(item));
    setOpen(false);
  };

  const limpiar = () => {
    onChange('', '');
    setQuery('');
    setOpen(false);
  };

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (!containerRef.current?.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const displayInput = open ? query : selected ? etiquetaMedicamento(selected) : query;

  return (
    <div ref={containerRef} className={className}>
      {label ? (
        <span className="text-xs font-semibold text-gray-600">
          {label}
          {required ? ' *' : ''}
        </span>
      ) : null}
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={displayInput}
          disabled={disabled || cargando}
          placeholder={cargando ? 'Cargando medicamentos…' : placeholder}
          className={inputClassName ?? inputBase}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            if (!e.target.value.trim()) {
              onChange('', '');
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              return;
            }
            if (e.key === 'Enter' && filtered[0]) {
              e.preventDefault();
              pick(filtered[0]);
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled || cargando}
          onClick={() => setOpen((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 disabled:opacity-40"
          aria-label="Abrir lista de medicamentos"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {open && !cargando && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-[200] mt-1 w-full max-h-52 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg py-1 text-sm"
          >
            {valueId ? (
              <li>
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 text-gray-500 hover:bg-gray-50 italic"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    limpiar();
                  }}
                >
                  — Sin medicamento —
                </button>
              </li>
            ) : null}
            {items.length === 0 && (
              <li className="px-3 py-2 text-amber-700">
                No hay medicamentos en el catálogo. Revise GET /medicamento en el servidor.
              </li>
            )}
            {items.length > 0 && filtered.length === 0 && (
              <li className="px-3 py-2 text-gray-400">Sin coincidencias.</li>
            )}
            {filtered.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={valueId === m.id}
                  className={`w-full text-left px-3 py-2 hover:bg-green-50 ${
                    valueId === m.id ? 'bg-green-50 text-green-800 font-medium' : 'text-gray-700'
                  }`}
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    pick(m);
                  }}
                >
                  <span>{etiquetaMedicamento(m)}</span>
                  {m.codigo ? (
                    <span className="ml-2 text-[10px] text-gray-400 uppercase">{m.codigo}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {(errorCatalogo || (!usarExterno && catalogoHook.error)) && (
        <p className="text-[11px] text-amber-700">
          {errorCatalogo || catalogoHook.error}
        </p>
      )}
      {!cargando && items.length > 0 && !errorCatalogo && !catalogoHook.error ? (
        <p className="text-[11px] text-gray-500">{items.length} medicamento(s) en catálogo.</p>
      ) : null}
    </div>
  );
}
