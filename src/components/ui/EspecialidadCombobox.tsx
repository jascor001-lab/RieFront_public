'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useEspecialidadesCatalogo } from '@/hooks/useEspecialidadesCatalogo';
import {
  filtrarEspecialidades,
  normalizarTextoEsp,
  type EspecialidadItem,
} from '@/lib/especialidadApi';

type BaseProps = {
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
  /** Permite confirmar un texto que no está en el catálogo (médicos, área de procedencia). */
  allowCustom?: boolean;
  items?: EspecialidadItem[];
  cargando?: boolean;
  /** Si el padre ya cargó el catálogo, evita mostrar error del hook interno. */
  usarCatalogoExterno?: boolean;
  /** Mensaje de error del catálogo (cuando el padre carga el hook). */
  errorCatalogo?: string;
};

type ModoNombre = BaseProps & {
  mode?: 'nombre';
  value: string;
  onChange: (nombre: string) => void;
};

type ModoId = BaseProps & {
  mode: 'id';
  valueId: string | '';
  onChange: (id: string, nombre: string) => void;
  /** Permite agregar una especialidad nueva desde el mismo campo. */
  allowCreate?: boolean;
  onCreateNew?: (nombre: string) => Promise<{ id: string; nombre: string }>;
};

export type EspecialidadComboboxProps = ModoNombre | ModoId;

const inputBase =
  'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 disabled:text-gray-500';

function normalizarQuery(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function EspecialidadCombobox(props: EspecialidadComboboxProps) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creando, setCreando] = useState(false);

  const usarExterno = props.usarCatalogoExterno ?? props.items != null;
  const catalogoHook = useEspecialidadesCatalogo({ enabled: !usarExterno });
  const items = props.items ?? catalogoHook.items;
  const cargando = props.cargando ?? catalogoHook.cargando;

  const isIdMode = props.mode === 'id';
  const valueNombre = isIdMode
    ? (items.find((e) => e.id === props.valueId)?.nombre ?? '')
    : props.value;
  const selected = useMemo(() => {
    if (isIdMode && props.valueId) {
      return items.find((e) => e.id === props.valueId) ?? null;
    }
    const nombre = (isIdMode ? '' : props.value).trim();
    if (!nombre) return null;
    return (
      items.find((e) => normalizarTextoEsp(e.nombre) === normalizarTextoEsp(nombre)) ?? null
    );
  }, [items, props, isIdMode]);

  useEffect(() => {
    if (!open) {
      setQuery(selected?.nombre ?? valueNombre ?? '');
    }
  }, [open, selected, valueNombre]);

  const filtered = useMemo(
    () => filtrarEspecialidades(items, query),
    [items, query]
  );

  const queryNorm = normalizarQuery(query);
  const hayCoincidenciaExacta = items.some(
    (e) => normalizarTextoEsp(e.nombre) === queryNorm || normalizarTextoEsp(e.codigo) === queryNorm
  );

  const pick = (item: EspecialidadItem) => {
    if (isIdMode) {
      props.onChange(item.id, item.nombre);
    } else {
      props.onChange(item.nombre);
    }
    setQuery(item.nombre);
    setOpen(false);
  };

  const allowCreateId = isIdMode && props.allowCreate && !!props.onCreateNew;

  const confirmarTextoManual = () => {
    const texto = query.trim();
    if (!texto) return;
    if (isIdMode) {
      const porNombre = items.find((e) => normalizarTextoEsp(e.nombre) === normalizarQuery(texto));
      if (porNombre) {
        pick(porNombre);
        return;
      }
      if (allowCreateId) void agregarNuevoId();
      return;
    }
    props.onChange(texto);
    setOpen(false);
  };

  const agregarNuevoId = async () => {
    if (!isIdMode || !props.onCreateNew) return;
    const nombre = query.trim();
    if (!nombre || creando) return;
    setCreando(true);
    try {
      const creado = await props.onCreateNew(nombre);
      pick({ id: creado.id, nombre: creado.nombre, codigo: '', activo: true });
    } finally {
      setCreando(false);
    }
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

  const puedeAgregarNuevo = allowCreateId && queryNorm && !hayCoincidenciaExacta && !creando;
  const displayInput = open ? query : (selected?.nombre ?? valueNombre ?? '');

  return (
    <div ref={containerRef} className={props.className ?? 'block space-y-1'}>
      {props.label && (
        <span className="text-xs font-semibold text-gray-600">
          {props.label}
          {props.required ? ' *' : ''}
        </span>
      )}
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={displayInput}
          disabled={props.disabled || cargando || creando}
          placeholder={
            cargando
              ? 'Cargando especialidades…'
              : creando
                ? 'Agregando…'
                : (props.placeholder ??
                  (allowCreateId
                    ? 'Buscar o escribir para agregar especialidad…'
                    : 'Buscar o seleccionar especialidad…'))
          }
          className={props.inputClassName ?? inputBase}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            setOpen(true);
            if (!isIdMode && props.allowCustom) {
              props.onChange(v);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              return;
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              if (filtered[0] && !allowCreateId) pick(filtered[0]);
              else if (puedeAgregarNuevo) void agregarNuevoId();
              else if (filtered[0]) pick(filtered[0]);
              else if (props.allowCustom && !isIdMode) confirmarTextoManual();
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={props.disabled || cargando}
          onClick={() => setOpen((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 disabled:opacity-40"
          aria-label="Abrir lista de especialidades"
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
            {items.length > 0 && filtered.length === 0 && !props.allowCustom && (
              <li className="px-3 py-2 text-gray-400">Sin coincidencias en el catálogo.</li>
            )}
            {items.length === 0 && !props.allowCustom && (
              <li className="px-3 py-2 text-amber-700">
                No hay especialidades cargadas. Revise la conexión con el servidor.
              </li>
            )}
            {filtered.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected?.id === e.id}
                  className={`w-full text-left px-3 py-2 hover:bg-green-50 ${
                    (isIdMode ? props.valueId === e.id : selected?.id === e.id)
                      ? 'bg-green-50 text-green-800 font-medium'
                      : 'text-gray-700'
                  }`}
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    pick(e);
                  }}
                >
                  <span>{e.nombre}</span>
                  {e.codigo ? (
                    <span className="ml-2 text-[10px] text-gray-400 uppercase">{e.codigo}</span>
                  ) : null}
                  {!e.activo ? (
                    <span className="ml-2 text-[10px] font-semibold uppercase text-gray-500">
                      Inactiva
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
            {puedeAgregarNuevo ? (
              <li className="border-t border-gray-100">
                <button
                  type="button"
                  disabled={creando}
                  className="w-full text-left px-3 py-2 text-green-700 hover:bg-green-50 font-medium"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    void agregarNuevoId();
                  }}
                >
                  {creando ? 'Agregando…' : `+ Agregar «${query.trim()}»`}
                </button>
              </li>
            ) : null}
            {props.allowCustom && queryNorm && !hayCoincidenciaExacta && !isIdMode && (
              <li className="border-t border-gray-100">
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 text-green-700 hover:bg-green-50 font-medium"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    confirmarTextoManual();
                  }}
                >
                  Usar texto: &quot;{query.trim()}&quot;
                </button>
              </li>
            )}
          </ul>
        )}
      </div>
      {(props.errorCatalogo || (catalogoHook.error && !usarExterno)) ||
      (usarExterno && items.length === 0 && !cargando) ? (
        <p className="text-[11px] text-amber-700">
          {props.errorCatalogo ||
            catalogoHook.error ||
            'No se cargaron especialidades desde el servidor.'}
        </p>
      ) : null}
      {!cargando && items.length > 0 && !props.errorCatalogo && !catalogoHook.error ? (
        <p className="text-[11px] text-gray-500">{items.length} especialidad(es) disponible(s).</p>
      ) : null}
    </div>
  );
}
