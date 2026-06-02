'use client';

export type ModoCatalogoCreacion = 'crear' | 'catalogo';

type Props = {
  value: ModoCatalogoCreacion;
  onChange: (modo: ModoCatalogoCreacion) => void;
  disabled?: boolean;
};

export function ModoCatalogoCreacionToggle({ value, onChange, disabled }: Props) {
  const btn = (modo: ModoCatalogoCreacion, label: string) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(modo)}
      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
        value === modo
          ? 'bg-green-600 text-white shadow-sm'
          : 'text-gray-600 hover:bg-green-50'
      } disabled:opacity-50`}
    >
      {label}
    </button>
  );

  return (
    <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1 gap-0.5">
      {btn('crear', 'Crear nueva')}
      {btn('catalogo', 'Del catálogo')}
    </div>
  );
}
