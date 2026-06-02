import type { User } from '@/api/authService';
import { allowLocalAuth } from '@/lib/security';

const DEV_SESSION_KEY = 'molirie_dev_session';
const SESSION_OK_KEY = 'molirie_session_ok';

export function marcarSesionOk(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SESSION_OK_KEY, '1');
  } catch {
    /* quota */
  }
}

export function tieneSesionOk(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(SESSION_OK_KEY) === '1';
}

export function limpiarSesionOk(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(SESSION_OK_KEY);
}

export function guardarSesionDiseno(user: User): void {
  if (typeof window === 'undefined') return;
  if (!allowLocalAuth()) return;
  try {
    localStorage.setItem(DEV_SESSION_KEY, JSON.stringify(user));
    marcarSesionOk();
  } catch {
    /* storage lleno o bloqueado */
  }
}

export function leerSesionDiseno(): User | null {
  if (typeof window === 'undefined' || !allowLocalAuth()) return null;
  try {
    const raw = localStorage.getItem(DEV_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    if (!parsed || typeof parsed.name !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function limpiarSesionDiseno(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(DEV_SESSION_KEY);
  limpiarSesionOk();
}

export function tieneSesionDiseno(): boolean {
  return leerSesionDiseno() !== null;
}

/** Sesión válida: token API, modo diseño o bandera tras login local. */
export function tieneSesionActivaCliente(): boolean {
  if (typeof window === 'undefined') return false;
  if (localStorage.getItem('token')?.trim()) return true;
  if (tieneSesionOk()) return true;
  return tieneSesionDiseno();
}
