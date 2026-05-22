'use client';

import { type ReactNode } from 'react';

export type TabMotionDirection = 'forward' | 'back' | 'none';

const motionClass: Record<TabMotionDirection, string> = {
  forward: 'animate-tab-slide-forward',
  back: 'animate-tab-slide-back',
  none: 'animate-tab-in',
};

type AnimatedTabPanelProps = {
  /** Cambia al cambiar de pestaña para re-disparar la animación. */
  panelKey: string;
  direction?: TabMotionDirection;
  className?: string;
  children: ReactNode;
};

/** Contenedor con entrada suave al cambiar de pestaña o sub-pestaña. */
export function AnimatedTabPanel({
  panelKey,
  direction = 'forward',
  className = '',
  children,
}: AnimatedTabPanelProps) {
  return (
    <div
      key={panelKey}
      className={`${motionClass[direction]} will-change-[transform,opacity] ${className}`.trim()}
      role="tabpanel"
    >
      {children}
    </div>
  );
}
