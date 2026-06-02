'use client';

import { useState, useEffect, type ChangeEvent } from 'react';
import { FechaInput } from '@/components/ui/FechaInput';
import dynamic from 'next/dynamic';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useHistoriasStore } from '@/store/useHistoriasStore';

const AddressMapPicker = dynamic(() => import('@/components/pacientes/AddressMapPicker'), {
  ssr: false,
  loading: () => (
    <div className="h-[220px] w-full rounded-xl bg-gray-100 animate-pulse flex items-center justify-center text-sm text-gray-500">
      Cargando mapa…
    </div>
  ),
});
import {
  calcularEdadDesdeFechaNacimiento,
  esCodigoDni,
  parseTiposDocumentoApi,
  type TipoDocumentoItem,
} from '@/lib/tipoDocumento';

type TabType = 'admision' | 'registro';

export default function EditarHistoriaPage() {
  const router = useRouter();
  const params = useParams();
  const idStr = Array.isArray(params?.id) ? params.id[0] : params?.id;
  
  const { historias, updateHistoria } = useHistoriasStore();
  const [activeTab, setActiveTab] = useState<TabType>('admision');
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumentoItem[]>([]);
  const [cargandoTipos, setCargandoTipos] = useState(true);

  const [formData, setFormData] = useState({
    codigo: '',
    estado: 'Activa' as 'Activa' | 'En revisión' | 'Cerrada',
    nombrePaciente: '',
    apellidoPaterno: '',
    apellidoMaterno: '',
    tipoDocumento: 'DNI',
    tipoDocumentoId: 0,
    dni: '',
    fechaNacimiento: '', // Solo almacenamos edad pero podemos pedirla si se necesita
    sexo: 'Femenino',
    edad: '',
    telefono: '',
    email: '',
    direccion: '',
    direccionLat: '',
    direccionLng: '',
    // Consulta (seguimiento)
    peso: '',
    talla: '',
    temperatura: '',
    imc: '',
    motivoConsulta: '',
    medicamentos: '',
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const urls = [
          '/api/tablas-maestras/tipo-documento/activos',
          '/api/tablas-maestras/tipo-documento',
        ];
        let lista: TipoDocumentoItem[] = [];
        for (const url of urls) {
          const res = await fetch(url, { method: 'GET', cache: 'no-store' });
          if (!res.ok) continue;
          const body = await res.json().catch(() => []);
          lista = parseTiposDocumentoApi(body);
          if (lista.length > 0) break;
        }
        if (cancelled || lista.length === 0) return;
        setTiposDocumento(lista);
      } catch {
        /* mantener fallback */
      } finally {
        if (!cancelled) setCargandoTipos(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (idStr) {
      const historiaId = parseInt(idStr, 10);
      const historia = historias.find(h => h.id === historiaId);
      if (historia) {
        // Parsear nombre y apellido (superficialmente)
        const partesNombre = historia.paciente.split(' ');
        const nombre = partesNombre[0] || '';
        const apePaterno = partesNombre[1] || '';
        const apeMaterno = partesNombre.slice(2).join(' ') || '';

        // Intentar parsear motivo y antecedentes basados en la plantilla de creación
        let motivoConsulta = '';
        if (historia.motivo) {
          const mMotivo =
            historia.motivo.match(/Motivo:\s*(.*?)(\n|$)/) ??
            historia.motivo.match(/Inmuno:\s*(.*?)(\n|$)/);
          if (mMotivo) motivoConsulta = mMotivo[1];
        }

        let sexo = 'Femenino';
        let medicamentos = '';
        let peso = '';
        let talla = '';
        let temperatura = '';
        let imc = '';

        if (historia.antecedentes) {
          const mSexo = historia.antecedentes.match(/(?:Género|Sexo):\s*(.*?)(\n|$)/);
          const mMed = historia.antecedentes.match(/Medicamentos:\s*(.*?)(\n|$)/);
          const mTriaje = historia.antecedentes.match(/Triaje:\s*Peso\s*(.*?)kg,\s*Talla\s*(.*?)m,\s*Temp\s*(.*?)°C,\s*IMC\s*(.*)/);
          
          if (mSexo) sexo = mSexo[1];
          if (mMed) medicamentos = mMed[1];
          if (mTriaje) {
            peso = mTriaje[1];
            talla = mTriaje[2];
            temperatura = mTriaje[3];
            imc = mTriaje[4];
          }
        }

        const codigoTipo = (historia.tipoDocumento || 'DNI').toUpperCase();
        const tipoEncontrado = tiposDocumento.find((t) => t.codigo === codigoTipo);
        setFormData({
          codigo: historia.codigo,
          estado: historia.estado,
          nombrePaciente: nombre,
          apellidoPaterno: apePaterno,
          apellidoMaterno: apeMaterno,
          tipoDocumento: codigoTipo,
          tipoDocumentoId: tipoEncontrado?.id ?? 0,
          dni: historia.dni || '',
          fechaNacimiento: '', // No guardada en la store de forma explícita
          sexo: historia.genero || sexo,
          edad: historia.edad.toString(),
          telefono: historia.telefono || '',
          email: historia.email || '',
          direccion: historia.distrito || '',
          direccionLat: '',
          direccionLng: '',
          peso,
          talla,
          temperatura,
          imc,
          motivoConsulta,
          medicamentos,
        });
      }
    }
  }, [idStr, historias, tiposDocumento]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'tipoDocumentoId') {
      const id = Number.parseInt(value, 10);
      const tipo = tiposDocumento.find((t) => t.id === id);
      setFormData((prev) => ({
        ...prev,
        tipoDocumentoId: Number.isFinite(id) ? id : prev.tipoDocumentoId,
        tipoDocumento: tipo?.codigo ?? prev.tipoDocumento,
      }));
      return;
    }
    if (name === 'fechaNacimiento') {
      const edadCalc = value ? String(calcularEdadDesdeFechaNacimiento(value)) : '';
      setFormData((prev) => ({
        ...prev,
        fechaNacimiento: value,
        edad: edadCalc,
      }));
      return;
    }
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const esDniActual = esCodigoDni(formData.tipoDocumento);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const motivoText = `[Consulta]\nMotivo: ${formData.motivoConsulta}`;
    const antecedentesText = `Género: ${formData.sexo}\nMedicamentos: ${formData.medicamentos}\nTriaje: Peso ${formData.peso}kg, Talla ${formData.talla}m, Temp ${formData.temperatura}°C, IMC ${formData.imc}`;
    const now = new Date();
    const fechaRegistro = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;

    const historiaId = parseInt(idStr as string, 10);
    const historia = historias.find((h) => h.id === historiaId);

    updateHistoria(historiaId, {
      paciente: `${formData.nombrePaciente} ${formData.apellidoPaterno} ${formData.apellidoMaterno}`.trim(),
      edad: Number(formData.edad),
      tipoDocumento: formData.tipoDocumento,
      dni: formData.dni,
      terapeuta: historia?.terapeuta || 'Sin asignar',
      distrito: formData.direccion,
      diagnostico: historia?.diagnostico || 'Pendiente',
      estado: formData.estado,
      ultimaActualizacion: fechaRegistro,
      motivo: motivoText,
      antecedentes: antecedentesText,
      resumenClinico: historia?.resumenClinico,
      genero: formData.sexo,
      telefono: formData.telefono,
      email: formData.email,
      fechaPrimeraConsulta: historia?.fechaPrimeraConsulta,
    });

    router.push(`/dashboard/historias-clinicas`);
  };

  if (!formData.codigo) {
    return <div className="p-8 text-center text-gray-500">Cargando datos de historia...</div>;
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/dashboard/historias-clinicas" className="inline-flex items-center text-sm font-medium text-green-600 hover:text-green-800 mb-2 transition-colors">
            <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            Volver a Historias Clínicas
          </Link>
          <h1 className="text-2xl font-bold text-gray-800">Editar Historia Clínica</h1>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('admision')}
          className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === 'admision' ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          Admisión
        </button>
        <button
          onClick={() => setActiveTab('registro')}
          className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === 'registro' ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          Seguimiento — Consulta
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-6 md:p-8">

          {/* TAB 1: ADMISIÓN */}
          {activeTab === 'admision' && (
            <section className="space-y-6 animate-in fade-in duration-300">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="text-lg font-bold text-gray-800">Datos del Paciente-Admisión</h3>
                <span className="text-xs font-mono font-bold bg-green-100 text-green-700 px-3 py-1 rounded-full">{formData.codigo}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nombres</label>
                  <input required name="nombrePaciente" value={formData.nombrePaciente} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ape. Paterno</label>
                  <input required name="apellidoPaterno" value={formData.apellidoPaterno} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ape. Materno</label>
                  <input name="apellidoMaterno" value={formData.apellidoMaterno} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Documento de Identidad</label>
                  <div className="flex bg-gray-50/50 rounded-xl border border-gray-200 overflow-hidden focus-within:ring-2 focus-within:ring-green-500 focus-within:border-green-500 transition-colors">
                    <select
                      name="tipoDocumentoId"
                      value={formData.tipoDocumentoId}
                      onChange={handleChange}
                      disabled={cargandoTipos || tiposDocumento.length === 0}
                      className="bg-transparent border-none py-2.5 pl-3 pr-8 text-sm text-gray-700 focus:ring-0 cursor-pointer min-w-[6rem]"
                    >
                      {tiposDocumento.length === 0 ? (
                        <option value={formData.tipoDocumentoId}>{formData.tipoDocumento || 'DNI'}</option>
                      ) : (
                        tiposDocumento.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.codigo}
                          </option>
                        ))
                      )}
                    </select>
                    <div className="w-px bg-gray-200"></div>
                    <input
                      required
                      name="dni"
                      value={formData.dni}
                      onChange={handleChange}
                      placeholder={esDniActual ? '8 dígitos' : 'Alfanumérico'}
                      className="w-full text-sm border-none bg-transparent py-2.5 px-3 focus:ring-0"
                      maxLength={esDniActual ? 8 : 15}
                      pattern={esDniActual ? '\\d{8}' : undefined}
                      title={esDniActual ? 'Debe contener 8 dígitos numéricos' : `Número de ${formData.tipoDocumento || 'documento'}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sexo</label>
                  <select name="sexo" value={formData.sexo} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50">
                    <option value="Femenino">Femenino</option>
                    <option value="Masculino">Masculino</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Nacimiento</label>
                  <FechaInput
                    name="fechaNacimiento"
                    value={formData.fechaNacimiento}
                    onChange={(fechaNacimiento) =>
                      handleChange({
                        target: { name: 'fechaNacimiento', value: fechaNacimiento },
                      } as ChangeEvent<HTMLInputElement>)
                    }
                    className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Edad</label>
                  <input
                    readOnly
                    name="edad"
                    value={formData.edad}
                    className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-100/80 text-gray-700 cursor-default"
                    title="Se calcula al elegir la fecha de nacimiento"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                  <input type="tel" name="telefono" value={formData.telefono} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div className="md:col-span-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">E-mail</label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <AddressMapPicker
                  value={{
                    direccion: formData.direccion,
                    lat: formData.direccionLat,
                    lng: formData.direccionLng,
                  }}
                  onChange={(next) =>
                    setFormData((prev) => ({
                      ...prev,
                      direccion: next.direccion,
                      direccionLat: next.lat,
                      direccionLng: next.lng,
                    }))
                  }
                />
              </div>
              <div className="flex justify-end pt-4">
                <button type="button" onClick={() => setActiveTab('registro')} className="bg-green-600 text-white px-6 py-2 rounded-xl text-sm">Siguiente: Consulta</button>
              </div>
            </section>
          )}

          {activeTab === 'registro' && (
            <section className="space-y-6 animate-in fade-in duration-300">
              <h3 className="text-lg font-bold text-gray-800 border-b pb-2">Seguimiento clínico — Consulta</h3>
              
              {/* Vista previa de Admisión */}
              {formData.dni && (
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div className="col-span-full font-bold text-blue-800 uppercase tracking-tight">Resumen de Admisión:</div>
                  <p className="col-span-2"><span className="font-semibold">Paciente:</span> {formData.nombrePaciente || '---'} {formData.apellidoPaterno} {formData.apellidoMaterno}</p>
                  <p><span className="font-semibold">{formData.tipoDocumento || 'Documento'}:</span> {formData.dni || '---'}</p>
                  <p><span className="font-semibold">Edad/Sexo:</span> {formData.edad || '--'} años, {formData.sexo || '--'}</p>
                </div>
              )}

              <div className="space-y-4">
                <h4 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-2">
                  Signos vitales
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Peso (kg)</label>
                  <input name="peso" value={formData.peso} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Talla (m)</label>
                  <input name="talla" value={formData.talla} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Temp (°C)</label>
                  <input name="temperatura" value={formData.temperatura} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">IMC</label>
                  <input name="imc" value={formData.imc} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-2">
                  Acta de Antecedentes
                </h4>
                <div className="grid grid-cols-1 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Motivo de consulta</label>
                  <input name="motivoConsulta" value={formData.motivoConsulta} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" placeholder="Motivo de la atención, síntomas principales…" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Medicamentos Administrados Regularmente</label>
                  <textarea name="medicamentos" value={formData.medicamentos} onChange={handleChange} rows={2} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50" />
                </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-6 pt-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Estado de Historia Clínica</label>
                  <select name="estado" value={formData.estado} onChange={handleChange} className="w-full text-sm rounded-xl border-gray-200 py-2.5 bg-gray-50/50">
                    <option value="Activa">Activa</option>
                    <option value="En revisión">En revisión</option>
                    <option value="Cerrada">Cerrada</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <button type="button" onClick={() => setActiveTab('admision')} className="text-gray-600 text-sm font-medium">Anterior</button>
                <button type="submit" className="bg-green-600 text-white px-6 py-2 rounded-xl text-sm">Guardar Cambios</button>
              </div>
            </section>
          )}

        </div>
      </form>
    </div>
  );
}
