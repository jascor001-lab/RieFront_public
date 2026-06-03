'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

export type CatalogoCreatableItem = {
  id: string;
  nombre: string;
  codigo?: string;
  activo?: boolean;
};

type Props = {
  label: string;
  required?: boolean;
  disabled?: boolean;
  cargando?: boolean;
  items: CatalogoCreatableItem[];
  valueId: string;
  placeholder?: string;
  hint?: string;
  errorHint?: string;
  inputClassName?: string;
  onChange: (id: string, nombre: string) => void;
  onCreateNew: (nombre: string) => Promise<{ id: string; nombre: string }>;
};

const inputBase =
  'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500';

function normalizarQuery(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function filtrar(items: CatalogoCreatableItem[], query: string) {
  const q = normalizarQuery(query);
  if (!q) return items;
  return items.filter((e) => {
    const n = normalizarQuery(e.nombre);
    const c = normalizarQuery(e.codigo ?? '');
    return n.includes(q) || c.includes(q) || n.startsWith(q);
  });
}

export function CatalogoCreatableCombobox({
  label,
  required,
  disabled,
  cargando,
  items,
  valueId,
  placeholder = 'Buscar o escribir para agregar…',
  hint,
  errorHint,
  inputClassName,
  onChange,
  onCreateNew,
}: Props) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creando, setCreando] = useState(false);

  const selected = useMemo(
    () => items.find((e) => e.id === valueId) ?? null,
    [items, valueId]
  );

  useEffect(() => {
    if (!open) setQuery(selected?.nombre ?? '');
  }, [open, selected]);

  const filtered = useMemo(() => filtrar(items, query), [items, query]);
  const queryNorm = normalizarQuery(query);
  const hayExacta = items.some(
    (e) =>
      normalizarQuery(e.nombre) === queryNorm ||
      normalizarQuery(e.codigo ?? '') === queryNorm
  );
  const puedeAgregar = queryNorm.length > 0 && !hayExacta && !creando;

  const pick = (item: CatalogoCreatableItem) => {
    onChange(item.id, item.nombre);
    setQuery(item.nombre);
    setOpen(false);
  };

  const agregarNuevo = async () => {
    const nombre = query.trim();
    if (!nombre || creando) return;
    setCreando(true);
    try {
      const creado = await onCreateNew(nombre);
      pick({ id: creado.id, nombre: creado.nombre });
    } finally {
      setCreando(false);
    }
  };

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (!containerRef.current?.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const displayInput = open ? query : (selected?.nombre ?? '');

  return (
    <div ref={containerRef} className="block space-y-1 max-w-xl">
      <span className="text-xs font-semibold text-gray-600">
        {label}
        {required ? ' *' : ''}
      </span>
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          value={displayInput}
          disabled={disabled || cargando || creando}
          placeholder={cargando ? 'Cargando…' : placeholder}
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
            if (e.key === 'Enter' && puedeAgregar) {
              e.preventDefault();
              void agregarNuevo();
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled || cargando}
          onClick={() => setOpen((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          aria-label="Abrir lista"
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
            {filtered.length === 0 && !puedeAgregar ? (
              <li className="px-3 py-2 text-gray-400">Sin coincidencias.</li>
            ) : null}
            {filtered.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={valueId === e.id}
                  className={`w-full text-left px-3 py-2 hover:bg-green-50 ${
                    valueId === e.id ? 'bg-green-50 text-green-800 font-medium' : 'text-gray-700'
                  }`}
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    pick(e);
                  }}
                >
                  {e.nombre}
                  {e.codigo ? (
                    <span className="ml-2 text-[10px] text-gray-400 uppercase">{e.codigo}</span>
                  ) : null}
                  {e.activo === false ? (
                    <span className="ml-2 text-[10px] font-semibold uppercase text-gray-500">
                      Inactiva
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
            {puedeAgregar ? (
              <li className="border-t border-gray-100">
                <button
                  type="button"
                  disabled={creando}
                  className="w-full text-left px-3 py-2 text-green-700 hover:bg-green-50 font-medium"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    void agregarNuevo();
                  }}
                >
                  {creando ? 'Agregando…' : `+ Agregar «${query.trim()}»`}
                </button>
              </li>
            ) : null}
          </ul>
        )}
      </div>
      {errorHint ? <p className="text-[11px] text-amber-700">{errorHint}</p> : null}
      {hint && !errorHint ? <p className="text-[11px] text-gray-500">{hint}</p> : null}
    </div>
  );
}
