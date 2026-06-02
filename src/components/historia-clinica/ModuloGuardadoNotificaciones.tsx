'use client';

export type ModuloNotificacionItem = {
  id: string;
  titulo: string;
  mensaje: string;
  tipo: 'ok' | 'error';
};

type Props = {
  items: ModuloNotificacionItem[];
  onDismiss: (id: string) => void;
};

export function ModuloGuardadoNotificaciones({ items, onDismiss }: Props) {
  if (items.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 top-20 z-[60] flex w-[min(100%,22rem)] flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className={`pointer-events-auto animate-page-enter rounded-xl border px-4 py-3 shadow-lg ${
            item.tipo === 'ok'
              ? 'border-emerald-200 bg-white text-emerald-950'
              : 'border-red-200 bg-white text-red-900'
          }`}
        >
          <div className="flex items-start gap-2">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm ${
                item.tipo === 'ok' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
              }`}
              aria-hidden
            >
              {item.tipo === 'ok' ? '✓' : '!'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-snug">{item.titulo}</p>
              <p className="mt-0.5 text-xs leading-relaxed opacity-90">{item.mensaje}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              aria-label="Cerrar notificación"
            >
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
