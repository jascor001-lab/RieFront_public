'use client';

import { isAxiosError } from 'axios';
import { create } from 'zustand';
import { authService, LoginRequest, User } from '@/api/authService';
import { allowLocalAuth } from '@/lib/security';
import {
  guardarSesionDiseno,
  leerSesionDiseno,
  limpiarSesionDiseno,
  marcarSesionOk,
} from '@/lib/devSession';

// Usuarios locales para validación sin backend
interface LocalUser {
  email: string;
  password: string;
  user: User;
}

const LOCAL_USERS: LocalUser[] = [
  {
    email: 'admin@molirie.com',
    password: 'Admin2026*',
    user: { name: 'Administrador', lastname: 'Molirie', age: 40, area: 'Administracion' },
  },
  {
    email: 'jl.reategui.schrader@gmail.com',
    password: 'Mdlvm 2025*',
    user: { name: 'Jose Luis', lastname: 'Reategui', age: 38, area: 'Neurologia' },
  },
  {
    email: 'doctor@molirie.com',
    password: 'Doctor2025*',
    user: { name: 'Maria', lastname: 'Garcia', age: 35, area: 'Pediatria' },
  },
  {
    email: 'recepcion@molirie.com',
    password: 'Recepcion2025*',
    user: { name: 'Ana', lastname: 'Lopez', age: 28, area: 'Admision' },
  },
];

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginRequest) => Promise<boolean>;
  /** Acceso desde pantalla principal sin credenciales (ingreso externo en otra ruta). */
  enterSession: () => void;
  logout: () => void;
  clearError: () => void;
  /** Restaura sesión de diseño tras recargar (solo desarrollo). */
  hydrateDesignSession: () => boolean;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  login: async (credentials: LoginRequest) => {
    set({ isLoading: true, error: null });
    try {
      // Intentar login con el backend
      const response = await authService.login(credentials);

      if (response.token) {
        localStorage.setItem('token', response.token);
      }
      marcarSesionOk();

      set({
        user: response.user,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (error: unknown) {
      const credEmail = credentials.email.trim().toLowerCase();
      const credPass = credentials.password;
      const foundLocal = allowLocalAuth()
        ? LOCAL_USERS.find(
            (u) => u.email.trim().toLowerCase() === credEmail && u.password === credPass
          )
        : undefined;
      if (foundLocal) {
        guardarSesionDiseno(foundLocal.user);
        set({
          user: foundLocal.user,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
        return true;
      }

      if (isAxiosError(error)) {
        const status = error.response?.status;
        const message =
          status === 404
            ? 'Credenciales incorrectas. Verifica tu email y contraseña.'
            : status === 500
              ? 'Error interno del servidor. Intenta más tarde.'
              : 'Credenciales incorrectas. Verifica tu email y contraseña.';

        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          error: message,
        });
        return false;
      }

      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: 'Credenciales incorrectas. Verifica tu email y contraseña.',
      });
      return false;
    }
  },

  enterSession: () => {
    if (!allowLocalAuth()) {
      set({
        isAuthenticated: false,
        isLoading: false,
        error: 'Configure SSO o habilite acceso local solo en desarrollo.',
      });
      return;
    }
    const defaultUser = LOCAL_USERS[0]?.user ?? {
      name: 'Personal',
      lastname: 'MoliRie',
      age: 0,
      area: 'Clinica',
    };
    guardarSesionDiseno(defaultUser);
    set({
      user: defaultUser,
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });
  },

  hydrateDesignSession: () => {
    const user = leerSesionDiseno();
    if (!user) return false;
    set({
      user,
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });
    return true;
  },

  logout: () => {
    localStorage.removeItem('token');
    limpiarSesionDiseno();
    set({
      user: null,
      isAuthenticated: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
