'use client';

export type StepTabItem<T extends string> = {
  id: T;
  label: string;
  disabled?: boolean;
};

type StepTabNavProps<T extends string> = {
  steps: StepTabItem<T>[];
  active: T;
  onChange: (id: T) => void;
  /** Barra de progreso bajo los pasos (como las pestañas principales). */
  showProgress?: boolean;
};

/**
 * Navegación por pasos con pill deslizante (misma sensación que Validación / Admisión / Seguimiento).
 */
export function StepTabNav<T extends string>({
  steps,
  active,
  onChange,
  showProgress = true,
}: StepTabNavProps<T>) {
  const activeIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === active)
  );
  const progress = ((activeIndex + 1) / steps.length) * 100;
  const count = steps.length;

  return (
    <div className="space-y-2">
      <div
        className="relative grid gap-1 rounded-2xl border border-green-100 bg-white/90 p-1.5 shadow-inner shadow-emerald-100/40"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
        role="tablist"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute top-1.5 bottom-1.5 rounded-xl bg-gradient-to-r from-green-600 via-emerald-500 to-teal-500 shadow-md shadow-green-200/80 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `calc(${100 / count}% - 6px)`,
            left: `calc(${(100 / count) * activeIndex}% + 3px)`,
          }}
        />
        {steps.map((step) => {
          const isActive = step.id === active;
          return (
            <button
              key={step.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={step.disabled}
              onClick={() => onChange(step.id)}
              className={`relative z-10 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors duration-300 ease-out ${
                step.disabled
                  ? 'cursor-not-allowed opacity-45'
                  : isActive
                    ? 'text-white'
                    : 'text-gray-600 hover:text-green-700'
              }`}
            >
              {step.label}
            </button>
          );
        })}
      </div>
      {showProgress && (
        <div className="rounded-full bg-white/70 p-0.5 shadow-inner shadow-green-100/80">
          <div
            className="h-1.5 rounded-full bg-gradient-to-r from-green-500 via-emerald-400 to-teal-400 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
