'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  buscarDirecciones,
  geocodificarInverso,
  CENTRO_MAPA_LIMA,
  type LugarGeocodificado,
} from '@/lib/geocoding';
import { parseCoord } from './AddressMapInner';
import 'leaflet/dist/leaflet.css';

const AddressMapInner = dynamic(() => import('./AddressMapInner'), {
  ssr: false,
  loading: () => (
    <div className="h-[220px] w-full rounded-xl bg-gray-100 animate-pulse flex items-center justify-center text-sm text-gray-500">
      Cargando mapa…
    </div>
  ),
});

export type DireccionMapaValue = {
  direccion: string;
  lat: string;
  lng: string;
};

type Props = {
  value: DireccionMapaValue;
  onChange: (next: DireccionMapaValue) => void;
  disabled?: boolean;
  className?: string;
};

export default function AddressMapPicker({ value, onChange, disabled, className = '' }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [sugerencias, setSugerencias] = useState<LugarGeocodificado[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [geocodificando, setGeocodificando] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lat = parseCoord(value.lat, CENTRO_MAPA_LIMA[0]);
  const lng = parseCoord(value.lng, CENTRO_MAPA_LIMA[1]);
  const tieneMarcador = Boolean(value.lat.trim() && value.lng.trim());

  const aplicarUbicacion = useCallback(
    (direccion: string, latNum: number, lngNum: number) => {
      onChange({
        direccion,
        lat: latNum.toFixed(6),
        lng: lngNum.toFixed(6),
      });
    },
    [onChange]
  );

  const onMapClick = useCallback(
    async (latNum: number, lngNum: number) => {
      if (disabled) return;
      setGeocodificando(true);
      try {
        const dir = await geocodificarInverso(latNum, lngNum);
        aplicarUbicacion(dir || value.direccion, latNum, lngNum);
      } finally {
        setGeocodificando(false);
      }
    },
    [aplicarUbicacion, disabled, value.direccion]
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = busqueda.trim();
    if (q.length < 3) {
      setSugerencias([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setBuscando(true);
      try {
        const lista = await buscarDirecciones(q);
        setSugerencias(lista);
      } catch {
        setSugerencias([]);
      } finally {
        setBuscando(false);
      }
    }, 550);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [busqueda]);

  const elegirSugerencia = (item: LugarGeocodificado) => {
    setBusqueda('');
    setSugerencias([]);
    aplicarUbicacion(item.displayName, item.lat, item.lng);
  };

  return (
    <div className={`space-y-3 md:col-span-2 lg:col-span-3 ${className}`}>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Dirección</label>
        <input
          name="direccion"
          value={value.direccion}
          onChange={(e) => onChange({ ...value, direccion: e.target.value })}
          disabled={disabled}
          placeholder="Calle, número, distrito, ciudad"
          className="w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 disabled:opacity-70"
        />
      </div>

      <div className="relative">
        <label className="block text-sm font-medium text-gray-700 mb-1">Buscar en el mapa</label>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          disabled={disabled}
          placeholder="Ej. Av. Arequipa 123, Miraflores, Lima"
          className="w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-white disabled:opacity-70"
          autoComplete="off"
        />
        {buscando ? <p className="text-xs text-gray-500 mt-1">Buscando…</p> : null}
        {sugerencias.length > 0 && !disabled ? (
          <ul className="absolute z-[1000] mt-1 w-full max-h-48 overflow-auto rounded-xl border border-gray-200 bg-white shadow-lg text-sm">
            {sugerencias.map((s, i) => (
              <li key={`${s.lat}-${s.lng}-${i}`}>
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 hover:bg-green-50 text-gray-800"
                  onClick={() => elegirSugerencia(s)}
                >
                  {s.displayName}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="relative h-[220px] w-full overflow-hidden rounded-xl border border-gray-200">
        <AddressMapInner
          lat={lat}
          lng={lng}
          zoom={tieneMarcador ? 16 : 12}
          onMapClick={onMapClick}
          disabled={disabled}
        />
        {geocodificando ? (
          <div className="absolute inset-0 z-[500] flex items-center justify-center bg-white/60 text-sm text-gray-700">
            Obteniendo dirección…
          </div>
        ) : null}
      </div>

      <p className="text-xs text-gray-500">
        Haga clic en el mapa o elija un resultado de búsqueda. Coordenadas:{' '}
        {tieneMarcador ? (
          <span className="font-mono text-gray-700">
            {value.lat}, {value.lng}
          </span>
        ) : (
          'sin marcar'
        )}
      </p>
    </div>
  );
}
