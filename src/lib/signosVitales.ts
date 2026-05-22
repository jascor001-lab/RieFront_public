/** Validación y formato de signos vitales en formulario de consulta. */

import { toNumberOrNull } from '@/lib/registroSeguimientoBd';

export const TALLA_CM_MIN = 50;
export const TALLA_CM_MAX = 250;
export const TALLA_M_MIN = TALLA_CM_MIN / 100;
export const TALLA_M_MAX = TALLA_CM_MAX / 100;

/** Rango compatible con temperatura corporal humana viva (°C). */
export const TEMP_MIN = 34;
export const TEMP_MAX = 42;
export const TEMP_EJEMPLO = '36.5';

export const PESO_KG_MIN = 1;
export const PESO_KG_MAX = 350;

/** Solo dígitos y un separador decimal (`,` o `.`). */
export function sanitizarDecimalParcial(raw: string, maxDecimales = 2): string {
  let s = String(raw ?? '').replace(/,/g, '.');
  s = s.replace(/[^\d.]/g, '');
  const firstDot = s.indexOf('.');
  if (firstDot !== -1) {
    const entero = s.slice(0, firstDot);
    const dec = s.slice(firstDot + 1).replace(/\./g, '');
    s = `${entero}.${dec.slice(0, maxDecimales)}`;
  }
  return s;
}

/** Entero o decimal corto para estatura en cm (sin decimales en UI). */
export function sanitizarTallaCmParcial(raw: string): string {
  return sanitizarDecimalParcial(raw, 0).replace(/\./g, '');
}

export function tallaCmDesdeMetros(tallaM: number | null): string {
  if (tallaM == null || tallaM <= 0) return '';
  const cm = Math.round(tallaM * 100);
  return String(cm);
}

export function metrosDesdeTallaCmTexto(raw: string): string {
  const cm = toNumberOrNull(raw);
  if (cm == null) return '';
  const m = cm / 100;
  return String(Math.round(m * 1000) / 1000);
}

export function acotarTallaCm(raw: string): string {
  const n = toNumberOrNull(raw);
  if (n == null) return '';
  if (n < TALLA_CM_MIN) return String(TALLA_CM_MIN);
  if (n > TALLA_CM_MAX) return String(TALLA_CM_MAX);
  return String(Math.round(n));
}

export function acotarTemperatura(raw: string): string {
  const n = toNumberOrNull(raw);
  if (n == null) return '';
  const v = Math.round(n * 10) / 10;
  if (v < TEMP_MIN) return TEMP_MIN.toFixed(1);
  if (v > TEMP_MAX) return TEMP_MAX.toFixed(1);
  return v.toFixed(1);
}

/**
 * Formato automático XX.X: solo dígitos; el punto se inserta solo.
 * Ej. 356 → 35.6, 370 → 37.0, 365 → 36.5
 */
export function formatearTemperaturaAutomatica(raw: string, anterior = ''): string {
  const digits = String(raw ?? '')
    .replace(/,/g, '')
    .replace(/\D/g, '')
    .slice(0, 3);
  if (!digits) return '';

  if (digits.length >= 2 && Number(digits.slice(0, 2)) > TEMP_MAX) {
    return anterior;
  }

  let s: string;
  if (digits.length <= 2) {
    s = digits;
  } else {
    s = `${digits.slice(0, 2)}.${digits.slice(2)}`;
  }

  const n = toNumberOrNull(s);
  if (n != null && n > TEMP_MAX) return anterior;

  return s;
}

/** Al salir del campo: 37 → 37.0 y acotar a rango corporal 34–42. */
export function completarTemperaturaEnBlur(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';

  let s: string;
  if (digits.length >= 3) {
    s = `${digits.slice(0, 2)}.${digits.slice(2)}`;
  } else {
    s = `${digits}.0`;
  }
  return acotarTemperatura(s);
}

export function mensajeValidacionTallaCm(raw: string): string | null {
  const n = toNumberOrNull(raw);
  if (n == null) return null;
  if (n < TALLA_CM_MIN || n > TALLA_CM_MAX) {
    return `La estatura debe estar entre ${TALLA_CM_MIN} y ${TALLA_CM_MAX} cm.`;
  }
  return null;
}

export function mensajeValidacionTemperatura(raw: string): string | null {
  const s = String(raw ?? '').trim();
  if (s.length < 2 || s.endsWith('.')) return null;
  const n = toNumberOrNull(s);
  if (n == null) return null;
  if (n < TEMP_MIN || n > TEMP_MAX) {
    return `Temperatura corporal humana: entre ${TEMP_MIN} y ${TEMP_MAX} °C.`;
  }
  return null;
}

export function mensajeValidacionTallaMetros(tallaM: number | null): string | null {
  if (tallaM == null) return null;
  if (tallaM < TALLA_M_MIN || tallaM > TALLA_M_MAX) {
    return `La estatura debe estar entre ${TALLA_CM_MIN} y ${TALLA_CM_MAX} cm.`;
  }
  return null;
}
