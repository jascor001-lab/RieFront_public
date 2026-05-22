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
  'w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm bg-white focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500';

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
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(
    () => items.find((p) => p.key === valueKey) ?? null,
    [items, valueKey]
  );

  useEffect(() => {
    if (!open) setQuery(selected ? etiquetaPacienteRegistrado(selected) : '');
  }, [open, selected]);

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
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          disabled={disabled || cargando}
          value={open ? query : selected ? etiquetaPacienteRegistrado(selected) : query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (valueKey) onChange(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={cargando ? 'Cargando pacientes…' : placeholder}
          className={`${inputBase} ${inputClassName}`}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled || cargando}
          onClick={() => setOpen((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 p-1"
          aria-label="Abrir listado de pacientes"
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
            className="absolute z-40 mt-1 w-full max-h-60 overflow-auto rounded-xl border border-gray-200 bg-white shadow-lg"
          >
            {opciones.length === 0 ? (
              <p className="px-3 py-4 text-sm text-gray-500 text-center">
                No hay coincidencias. Registre al paciente en Pacientes o Historias Clínicas.
              </p>
            ) : (
              <ul className="py-1">
                {opciones.map((p) => (
                  <li key={p.key}>
                    <button
                      type="button"
                      className={`w-full text-left px-3 py-2.5 text-sm hover:bg-green-50 ${
                        p.key === valueKey ? 'bg-green-50 font-medium text-green-800' : 'text-gray-800'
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
      {hint ? <p className="text-[11px] text-gray-500">{hint}</p> : null}
    </div>
  );
}
