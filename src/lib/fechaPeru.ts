/** Fecha actual en zona horaria de Lima/Perú (YYYY-MM-DD para inputs `type="date"`). */
export function obtenerFechaPeruHoy(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
}
