/** Geocodificación con Nominatim (OpenStreetMap). Uso responsable: máx. 1 req/s en producción. */

export type LugarGeocodificado = {
  displayName: string;
  lat: number;
  lng: number;
};

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

function nominatimHeaders(): HeadersInit {
  return {
    Accept: 'application/json',
    'Accept-Language': 'es',
    'User-Agent': 'MoliRie-Frontend/1.0 (historia-clinica)',
  };
}

export async function buscarDirecciones(query: string): Promise<LugarGeocodificado[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const params = new URLSearchParams({
    format: 'json',
    q,
    countrycodes: 'pe',
    limit: '6',
    addressdetails: '1',
  });

  const res = await fetch(`${NOMINATIM_BASE}/search?${params}`, {
    headers: nominatimHeaders(),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as Array<{
    display_name?: string;
    lat?: string;
    lon?: string;
  }>;

  return data
    .map((item) => ({
      displayName: String(item.display_name ?? '').trim(),
      lat: Number(item.lat),
      lng: Number(item.lon),
    }))
    .filter((x) => x.displayName && Number.isFinite(x.lat) && Number.isFinite(x.lng));
}

export async function geocodificarInverso(lat: number, lng: number): Promise<string> {
  const params = new URLSearchParams({
    format: 'json',
    lat: String(lat),
    lon: String(lng),
    addressdetails: '1',
  });

  const res = await fetch(`${NOMINATIM_BASE}/reverse?${params}`, {
    headers: nominatimHeaders(),
  });
  if (!res.ok) return '';

  const data = (await res.json()) as { display_name?: string };
  return String(data.display_name ?? '').trim();
}

/** Centro por defecto: Lima, Perú */
export const CENTRO_MAPA_LIMA: [number, number] = [-12.0464, -77.0428];

export function parseCoord(value: string | undefined, fallback: number): number {
  const n = Number.parseFloat(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
}
