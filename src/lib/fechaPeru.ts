/** Fechas clínicas: siempre año de 4 dígitos (Perú / Lima). */

export const FECHA_ISO_MIN = '1000-01-01';
export const FECHA_ISO_MAX = '9999-12-31';

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_RE = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/;

/** Expande año de 2 dígitos a 4 (00–69 → 2000–2069; 70–99 → 1970–1999). */
function expandirAnioDosDigitos(yy: string): string {
  if (yy.length === 4) return yy;
  if (yy.length !== 2) return '';
  const n = Number.parseInt(yy, 10);
  if (!Number.isFinite(n)) return '';
  return String(n >= 70 ? 1900 + n : 2000 + n);
}

/**
 * Normaliza cualquier fecha de formulario a `YYYY-MM-DD` (año de 4 dígitos).
 * Devuelve '' si no es válida.
 */
export function normalizarFechaIso(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';

  const iso = s.match(ISO_RE);
  if (iso) {
    const yyyy = iso[1];
    if (yyyy.length !== 4) return '';
    return `${yyyy}-${iso[2]}-${iso[3]}`;
  }

  const dmy = s.match(DMY_RE);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = expandirAnioDosDigitos(dmy[3]);
    if (yyyy.length !== 4) return '';
    return `${yyyy}-${mm}-${dd}`;
  }

  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    if (yyyy < 1000 || yyyy > 9999) return '';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  return '';
}

export function pareceFechaIso(value: string): boolean {
  return !!normalizarFechaIso(value);
}

/** Muestra `DD/MM/YYYY` (año siempre 4 dígitos). */
export function formatearFechaDdMmYyyy(raw: unknown): string {
  const iso = normalizarFechaIso(raw);
  if (!iso) return '';
  const [, yyyy, mm, dd] = iso.match(ISO_RE) ?? [];
  return `${dd}/${mm}/${yyyy}`;
}

/** Fecha actual en zona horaria de Lima/Perú (`YYYY-MM-DD` para inputs date). */
export function obtenerFechaPeruHoy(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
}
