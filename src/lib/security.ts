/**
 * Utilidades de endurecimiento: sin logs sensibles en producción
 * y mensajes genéricos hacia el cliente.
 */

export const PUBLIC_ERROR_MESSAGE =
  'Ocurrió un error. Intenta de nuevo o contacta soporte.';

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/** Logs en consola / detalle API: nunca en producción. */
export function allowDevLogs(): boolean {
  if (isProduction()) return false;
  return process.env.ENABLE_DEV_LOGS !== 'false';
}

/**
 * Acceso local / modo diseño: activo en desarrollo por defecto.
 * Desactivar con NEXT_PUBLIC_ENABLE_LOCAL_AUTH=false.
 * En producción siempre deshabilitado.
 */
export function allowLocalAuth(): boolean {
  if (isProduction()) return false;
  return process.env.NEXT_PUBLIC_ENABLE_LOCAL_AUTH !== 'false';
}

export function allowSessionBypass(): boolean {
  return allowLocalAuth();
}

/** Detalle técnico solo para respuestas API en desarrollo (nunca en producción). */
export function devErrorSpread(
  err: unknown
): Record<string, never> | { detail: string } {
  if (!allowDevLogs()) return {};
  return {
    detail: err instanceof Error ? err.message : String(err),
  };
}

export function connectionErrorBody(
  message: string,
  err?: unknown
): { message: string; detail?: string } {
  const body: { message: string; detail?: string } = { message };
  const extra = devErrorSpread(err);
  if ('detail' in extra) body.detail = extra.detail;
  return body;
}

/** Mensaje seguro en UI cliente (error boundaries, callbacks). */
export function safeClientErrorMessage(
  error: Error & { digest?: string }
): string {
  if (allowDevLogs() && error.message?.trim()) {
    return error.message.trim();
  }
  if (error.digest) {
    return `${PUBLIC_ERROR_MESSAGE} (ref. ${error.digest})`;
  }
  return PUBLIC_ERROR_MESSAGE;
}
