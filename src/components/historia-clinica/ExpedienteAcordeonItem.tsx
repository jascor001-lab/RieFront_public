'use client';

import { useId, useRef, useState, type ReactNode } from 'react';

type ItemProps = {
  title: string;
  children: ReactNode;
  open: boolean;
  onToggle: () => void;
  index?: number;
  panelRef?: (el: HTMLDivElement | null) => void;
};

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-5 w-5 shrink-0 transition-all duration-300 ease-out-expo ${
        open ? 'rotate-180 text-green-600' : 'text-gray-400'
      }`}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.24 4.5a.75.75 0 01-1.08 0l-4.24-4.5a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/** Una fila del acordeón (controlada por ExpedienteAcordeonGrupo). */
export function ExpedienteAcordeonItem({
  title,
  children,
  open,
  onToggle,
  index = 0,
  panelRef,
}: ItemProps) {
  const panelId = useId();
  const headerId = useId();

  return (
    <div
      ref={panelRef}
      className="animate-accordion-item-in scroll-mt-8 motion-reduce:animate-none"
      style={{ animationDelay: `${index * 55}ms` }}
    >
      <div
        className={`overflow-hidden rounded-xl border transition-[border-color,box-shadow,background-color] duration-300 ease-out-expo motion-reduce:transition-none ${
          open
            ? 'border-green-200/90 bg-white shadow-md shadow-green-100/50 ring-1 ring-green-100/80'
            : 'border-gray-200 bg-gray-50/70 shadow-sm hover:border-gray-300 hover:bg-gray-50/95 hover:shadow'
        }`}
      >
        <button
          type="button"
          id={headerId}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-bold transition-colors duration-200 ease-out-expo focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500/40 focus-visible:ring-offset-2 ${
            open ? 'text-green-900' : 'text-emerald-900'
          }`}
        >
          <span className="leading-snug">{title}</span>
          <ChevronIcon open={open} />
        </button>

        <div
          id={panelId}
          role="region"
          aria-labelledby={headerId}
          className={`grid transition-[grid-template-rows] duration-300 ease-out-expo motion-reduce:transition-none ${
            open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          }`}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              className={`border-t border-gray-100/90 bg-white px-4 pb-4 pt-3 transition-opacity duration-300 ease-out-expo motion-reduce:transition-none ${
                open ? 'animate-accordion-panel-in opacity-100' : 'opacity-0'
              }`}
            >
              <div className="space-y-2">{children}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export type ExpedienteAcordeonGrupoItem = {
  key: string;
  title: string;
  content: ReactNode;
};

/** Acordeón exclusivo: solo una sección abierta a la vez. */
export function ExpedienteAcordeonGrupo({
  items,
  defaultOpenKey,
  className = 'space-y-2.5 scroll-smooth',
}: {
  items: ExpedienteAcordeonGrupoItem[];
  defaultOpenKey?: string | null;
  className?: string;
}) {
  const initial =
    defaultOpenKey !== undefined
      ? defaultOpenKey
      : items[0]?.key ?? null;
  const [openKey, setOpenKey] = useState<string | null>(initial);
  const refs = useRef<Map<string, HTMLDivElement>>(new Map());

  const toggle = (key: string) => {
    setOpenKey((prev) => {
      const next = prev === key ? null : key;
      if (next) {
        window.setTimeout(() => {
          refs.current.get(next)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 300);
      }
      return next;
    });
  };

  const setRef = (key: string) => (el: HTMLDivElement | null) => {
    if (el) refs.current.set(key, el);
    else refs.current.delete(key);
  };

  return (
    <div className={className}>
      {items.map((item, index) => (
        <ExpedienteAcordeonItem
          key={item.key}
          title={item.title}
          open={openKey === item.key}
          onToggle={() => toggle(item.key)}
          index={index}
          panelRef={setRef(item.key)}
        >
          {item.content}
        </ExpedienteAcordeonItem>
      ))}
    </div>
  );
}
