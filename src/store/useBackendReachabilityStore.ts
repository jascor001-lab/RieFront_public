'use client';

import { create } from 'zustand';

/** Tiempo sin reintentar peticiones tras detectar backend caído. */
export const BACKEND_OFFLINE_COOLDOWN_MS = 45_000;

type BackendReachabilityState = {
  /** null = aún no comprobado en esta sesión */
  conectado: boolean | null;
  mensaje: string;
  ultimaComprobacion: number;
  marcarOnline: () => void;
  marcarOffline: (mensaje: string) => void;
  /** Evita llamadas repetidas mientras el backend sigue caído. */
  debeOmitirFetch: () => boolean;
};

export const useBackendReachabilityStore = create<BackendReachabilityState>((set, get) => ({
  conectado: null,
  mensaje: '',
  ultimaComprobacion: 0,

  marcarOnline: () =>
    set({
      conectado: true,
      mensaje: '',
      ultimaComprobacion: Date.now(),
    }),

  marcarOffline: (mensaje) =>
    set({
      conectado: false,
      mensaje,
      ultimaComprobacion: Date.now(),
    }),

  debeOmitirFetch: () => {
    const { conectado, ultimaComprobacion } = get();
    if (conectado !== false) return false;
    return Date.now() - ultimaComprobacion < BACKEND_OFFLINE_COOLDOWN_MS;
  },
}));
