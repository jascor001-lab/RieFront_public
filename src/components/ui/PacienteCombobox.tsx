'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  etiquetaPacienteRegistrado,
  type PacienteRegistradoItem,
} from '@/lib/pacientesRegistrados';

export type PacienteComboboxProps = {
  label?: string;
  required?: boolean;
  disabled?: boolean;
  cargando?: boolean;
  items: PacienteRegistradoItem[];
  /** DNI normalizado del paciente seleccionado. */
  valueKey: string;
  onChange: (paciente: PacienteRegistradoItem | null) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  hint?: string;
};

function normalizarQuery(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const inputBase =
  'w-full rounded-xl border border-gray-200 pl-10 pr-10 py-2.5 text-sm bg-white focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500';

function IconoLupa({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
      />
    </svg>
  );
}

export function PacienteCombobox({
  label = 'Paciente registrado',
  required = false,
  disabled = false,
  cargando = false,
  items,
  valueKey,
  onChange,
  placeholder = 'Buscar paciente por nombre o documento…',
  className = '',
  inputClassName = '',
  hint,
}: PacienteComboboxProps) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(
    () => items.find((p) => p.key === valueKey) ?? null,
    [items, valueKey]
  );

  useEffect(() => {
    if (!open) setQuery(selected ? etiquetaPacienteRegistrado(selected) : '');
  }, [open, selected]);

  const abrirListado = () => {
    if (disabled) return;
    if (selected && query === etiquetaPacienteRegistrado(selected)) {
      setQuery('');
    }
    setOpen(true);
    inputRef.current?.focus();
  };

  const opciones = useMemo(() => {
    const q = normalizarQuery(query);
    if (!q) return items.slice(0, 80);
    return items
      .filter((p) => {
        const texto = `${p.nombreCompleto} ${p.dni} ${p.tipoDocumento} ${p.dniNorm}`.toLowerCase();
        return normalizarQuery(texto).includes(q);
      })
      .slice(0, 80);
  }, [items, query]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div ref={containerRef} className={`space-y-1 ${className}`}>
      {label ? (
        <span className="text-xs font-semibold text-gray-600">
          {label}
          {required ? <span className="text-red-500"> *</span> : null}
        </span>
      ) : null}
      <div className="relative flex gap-2">
        <div className="relative min-w-0 flex-1">
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            aria-hidden
          >
            <IconoLupa />
          </span>
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            disabled={disabled}
            autoComplete="off"
            value={open ? query : selected ? etiquetaPacienteRegistrado(selected) : query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (valueKey) onChange(null);
              setOpen(true);
            }}
            onFocus={abrirListado}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
                return;
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                if (opciones.length === 1) {
                  const p = opciones[0];
                  onChange(p);
                  setQuery(etiquetaPacienteRegistrado(p));
                  setOpen(false);
                } else {
                  abrirListado();
                }
              }
            }}
            placeholder={cargando ? 'Cargando pacientes...' : placeholder}
            className={`${inputBase} ${inputClassName}`}
          />
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => {
              if (open) setOpen(false);
              else abrirListado();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label={open ? 'Cerrar listado de pacientes' : 'Abrir listado de pacientes'}
          >
            <svg
              className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {open ? (
            <div
              id={listId}
              role="listbox"
              className="absolute z-40 mt-1 w-full max-h-60 overflow-auto rounded-xl border border-gray-200 bg-white shadow-lg"
            >
              {cargando ? (
                <p className="px-3 py-4 text-sm text-gray-500 text-center">Cargando pacientes...</p>
              ) : items.length === 0 ? (
                <p className="px-3 py-4 text-sm text-gray-500 text-center">
                  No hay pacientes en la base de datos. Regístrelos en la pestaña Pacientes.
                </p>
              ) : opciones.length === 0 ? (
                <p className="px-3 py-4 text-sm text-gray-500 text-center">
                  No hay coincidencias. Pruebe otro nombre o documento.
                </p>
              ) : (
                <ul className="py-1">
                  {!query.trim() && items.length > 80 ? (
                    <li className="px-3 py-2 text-[11px] text-gray-500 border-b border-gray-100">
                      Mostrando los primeros 80 pacientes. Escriba para filtrar.
                    </li>
                  ) : null}
                  {opciones.map((p) => (
                    <li key={p.key}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={p.key === valueKey}
                        className={`w-full text-left px-3 py-2.5 text-sm hover:bg-green-50 focus:bg-green-50 focus:outline-none ${
                          p.key === valueKey
                            ? 'bg-green-50 font-medium text-green-800'
                            : 'text-gray-800'
                        }`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onChange(p);
                          setQuery(etiquetaPacienteRegistrado(p));
                          setOpen(false);
                        }}
                      >
                        <span className="block font-medium">{p.nombreCompleto}</span>
                        <span className="block text-xs text-gray-500 font-mono">
                          {p.tipoDocumento} {p.dni}
                        </span>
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
          disabled={disabled}
          onClick={abrirListado}
          className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-green-600 bg-green-600 text-white shadow-sm transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          aria-label="Buscar y elegir paciente"
          title="Buscar paciente"
        >
          <IconoLupa className="h-5 w-5" />
        </button>
      </div>
      {hint ? <p className="text-[11px] text-gray-500">{hint}</p> : null}
    </div>
  );
}
