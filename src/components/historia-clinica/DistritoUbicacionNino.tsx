'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { buscarDirecciones, CENTRO_MAPA_LIMA, parseCoord } from '@/lib/geocoding';
import type { UbicacionPaciente } from '@/lib/ubicacionPaciente';
import { distritoParaExpediente } from '@/lib/ubicacionPaciente';
import 'leaflet/dist/leaflet.css';

const AddressMapInner = dynamic(() => import('@/components/pacientes/AddressMapInner'), {
  ssr: false,
  loading: () => (
    <div className="h-[200px] w-full bg-gray-100 animate-pulse flex items-center justify-center text-sm text-gray-500">
      Cargando mapa…
    </div>
  ),
});

const inputClass =
  'w-full text-sm rounded-xl border border-gray-200 py-2.5 px-3 bg-gray-50/50 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:bg-gray-100 disabled:text-gray-500';

type Props = {
  ubicacion: UbicacionPaciente;
  celularEmergencia?: string;
  onCelularEmergenciaChange?: (valor: string) => void;
  disabled?: boolean;
  className?: string;
};

/** Celular de emergencia + bloque unificado distrito/dirección/mapa Leaflet del paciente. */
export function DistritoUbicacionNino({
  ubicacion,
  celularEmergencia = '',
  onCelularEmergenciaChange,
  disabled = false,
  className = '',
}: Props) {
  const direccion = ubicacion.direccion.trim();
  const distrito = distritoParaExpediente(ubicacion);
  const latRegistrada = ubicacion.lat.trim();
  const lngRegistrada = ubicacion.lng.trim();
  const tieneCoordsRegistradas = Boolean(latRegistrada && lngRegistrada);

  const [coordsMapa, setCoordsMapa] = useState<[number, number]>(() => {
    if (tieneCoordsRegistradas) {
      return [parseCoord(latRegistrada, CENTRO_MAPA_LIMA[0]), parseCoord(lngRegistrada, CENTRO_MAPA_LIMA[1])];
    }
    return CENTRO_MAPA_LIMA;
  });
  const [geocodificando, setGeocodificando] = useState(false);

  useEffect(() => {
    if (tieneCoordsRegistradas) {
      setCoordsMapa([
        parseCoord(latRegistrada, CENTRO_MAPA_LIMA[0]),
        parseCoord(lngRegistrada, CENTRO_MAPA_LIMA[1]),
      ]);
      return;
    }
    if (!direccion) {
      setCoordsMapa(CENTRO_MAPA_LIMA);
      return;
    }

    let cancelled = false;
    setGeocodificando(true);
    void buscarDirecciones(direccion).then((lista) => {
      if (cancelled) return;
      const hit = lista[0];
      setCoordsMapa(hit ? [hit.lat, hit.lng] : CENTRO_MAPA_LIMA);
      setGeocodificando(false);
    });
    return () => {
      cancelled = true;
    };
  }, [direccion, latRegistrada, lngRegistrada, tieneCoordsRegistradas]);

  const [lat, lng] = coordsMapa;
  const zoom = tieneCoordsRegistradas || direccion ? 16 : 12;

  const celularField =
    onCelularEmergenciaChange ? (
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1">Celular de emergencia</label>
        <input
          type="tel"
          className={inputClass}
          disabled={disabled}
          placeholder="Ej. 999 888 777"
          value={celularEmergencia}
          onChange={(e) => onCelularEmergenciaChange(e.target.value)}
        />
      </div>
    ) : null;

  if (!direccion && !tieneCoordsRegistradas) {
    return (
      <div className={`space-y-4 ${className}`}>
        {celularField}
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
          Registre la dirección del niño en{' '}
          <strong>Pacientes → Agregar nuevo paciente</strong> para ver el distrito y el mapa aquí.
        </p>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {celularField}

      <section className="rounded-2xl border border-emerald-100 bg-emerald-50/30 overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-emerald-100/80 bg-white/60">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Domicilio
          </p>
        </div>

        <div className="px-4 pt-3 pb-2 bg-white/50 border-b border-emerald-50">
          <p className="text-[11px] font-semibold text-gray-500 mb-0.5">
            Distrito (desde dirección del niño)
          </p>
          <p className="text-sm font-medium text-gray-900">{distrito || '—'}</p>
          {direccion ? (
            <p className="text-xs text-gray-600 mt-1.5 leading-relaxed border-t border-gray-100 pt-1.5">
              {direccion}
            </p>
          ) : null}
        </div>

        <div className="relative h-[220px] w-full">
          <AddressMapInner lat={lat} lng={lng} zoom={zoom} onMapClick={() => {}} disabled />
          {geocodificando ? (
            <div className="absolute inset-0 z-[500] flex items-center justify-center bg-white/70 text-sm text-gray-700">
              Ubicando domicilio…
            </div>
          ) : null}
        </div>

        <p className="text-[11px] text-gray-500 px-4 py-2 bg-white/40 border-t border-emerald-50">
          {tieneCoordsRegistradas
            ? 'Mapa del domicilio registrado al dar de alta al paciente.'
            : 'Mapa según el domicilio del paciente (solo consulta).'}
        </p>
      </section>
    </div>
  );
}
