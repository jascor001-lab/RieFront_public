/** Ubicación del niño/adolescente (desde registro de paciente). */
export type UbicacionPaciente = {
  direccion: string;
  lat: string;
  lng: string;
};

/** Distritos frecuentes en Lima Metropolitana (detección en texto de dirección). */
const DISTRITOS_LIMA = [
  'Ancón',
  'Ate',
  'Barranco',
  'Breña',
  'Carabayllo',
  'Chaclacayo',
  'Chorrillos',
  'Cieneguilla',
  'Comas',
  'El Agustino',
  'Independencia',
  'Jesús María',
  'La Molina',
  'La Victoria',
  'Lince',
  'Los Olivos',
  'Lurigancho',
  'Lurín',
  'Magdalena del Mar',
  'Miraflores',
  'Pachacámac',
  'Pucusana',
  'Pueblo Libre',
  'Puente Piedra',
  'Punta Hermosa',
  'Punta Negra',
  'Rímac',
  'San Bartolo',
  'San Borja',
  'San Isidro',
  'San Juan de Lurigancho',
  'San Juan de Miraflores',
  'San Luis',
  'San Martín de Porres',
  'San Miguel',
  'Santa Anita',
  'Santa María del Mar',
  'Santa Rosa',
  'Santiago de Surco',
  'Surquillo',
  'Villa El Salvador',
  'Villa María del Triunfo',
] as const;

function normalizarParaBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Intenta obtener el nombre del distrito desde la dirección (Nominatim u texto libre). */
export function extraerDistritoDeDireccion(direccion: string): string {
  const d = direccion.trim();
  if (!d) return '';

  const norm = normalizarParaBusqueda(d);
  for (const distrito of DISTRITOS_LIMA) {
    if (norm.includes(normalizarParaBusqueda(distrito))) {
      return distrito;
    }
  }

  const partes = d
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (partes.length >= 2) {
    const sinPais = partes.filter(
      (p) => !/^(peru|perú|lima province|lima|callao)$/i.test(p.trim())
    );
    if (sinPais.length >= 1) {
      const candidato = sinPais[Math.max(0, sinPais.length - 2)] ?? sinPais[0];
      if (candidato && candidato.length <= 48) return candidato;
    }
  }

  return d;
}

/** Texto que se guarda en expediente.datosGenerales.distrito. */
export function distritoParaExpediente(ubicacion: UbicacionPaciente): string {
  const dir = ubicacion.direccion.trim();
  if (!dir) return '';
  const distrito = extraerDistritoDeDireccion(dir);
  return distrito || dir;
}

export function ubicacionDesdeFilaPaciente(
  row: Record<string, unknown> | null | undefined
): UbicacionPaciente {
  if (!row || typeof row !== 'object') {
    return { direccion: '', lat: '', lng: '' };
  }
  const direccion = String(
    row.vivienda_direccion ?? row.direccion ?? row.addres ?? row.address ?? ''
  ).trim();
  const lat = String(row.vivienda_latitud ?? row.latitud ?? row.latitude ?? '').trim();
  const lng = String(row.vivienda_longitud ?? row.longitud ?? row.longitude ?? '').trim();
  return { direccion, lat, lng };
}
