'use client';

import { useState } from 'react';

type Props = {
  titulo: string;
  labelNombre: string;
  placeholder?: string;
  disabled?: boolean;
  onCrear: (nombre: string) => Promise<void>;
};

export function NuevoItemCatalogoPanel({
  titulo,
  labelNombre,
  placeholder = 'Nombre…',
  disabled = false,
  onCrear,
}: Props) {
  const [nombre, setNombre] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const handleCrear = async () => {
    setError('');
    setOk('');
    const n = nombre.trim();
    if (!n) {
      setError('Escriba un nombre.');
      return;
    }
    setCargando(true);
    try {
      await onCrear(n);
      setOk('Creado y seleccionado.');
      setNombre('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="rounded-xl border border-dashed border-green-200 bg-green-50/30 p-3 space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-green-900">{titulo}</p>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-700">{labelNombre}</span>
        <input
          type="text"
          disabled={disabled || cargando}
          value={nombre}
          onChange={(e) => {
            setNombre(e.target.value);
            setError('');
            setOk('');
          }}
          placeholder={placeholder}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
        />
      </label>
      <button
        type="button"
        disabled={disabled || cargando}
        onClick={() => void handleCrear()}
        className="rounded-lg border border-green-300 bg-white px-3 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-50 disabled:opacity-50"
      >
        {cargando ? 'Creando…' : 'Crear y usar'}
      </button>
      {ok ? <p className="text-xs text-green-700">{ok}</p> : null}
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
