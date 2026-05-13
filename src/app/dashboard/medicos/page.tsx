'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMedicosStore, type Medico, type MedicoEstado } from '@/store/useMedicosStore';

type NuevoMedicoForm = {
  nombres: string;
  apellidos: string;
  dni: string;
  cmp: string;
  especialidad: string;
  fechaNacimiento: string;
  edad: string;
  telefono: string;
  email: string;
};

const estadoStyles: Record<MedicoEstado, string> = {
  Activo: 'bg-green-100 text-green-700',
  Inactivo: 'bg-gray-100 text-gray-600',
};

function calcularEdadDesdeFecha(fechaNacimientoIso: string): number | null {
  if (!fechaNacimientoIso) return null;
  const nacimiento = new Date(fechaNacimientoIso);
  if (Number.isNaN(nacimiento.getTime())) return null;
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const m = hoy.getMonth() - nacimiento.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
  return Math.max(0, edad);
}

export default function MedicosPage() {
  const [buscar, setBuscar] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'Todos' | MedicoEstado>('Todos');
  const [mostrarNuevo, setMostrarNuevo] = useState(false);
  const [selectedMedico, setSelectedMedico] = useState<Medico | null>(null);

  const [nuevoMedico, setNuevoMedico] = useState<NuevoMedicoForm>({
    nombres: '',
    apellidos: '',
    dni: '',
    cmp: '',
    especialidad: '',
    fechaNacimiento: '',
    edad: '',
    telefono: '',
    email: '',
  });

  const medicos = useMedicosStore((s) => s.medicos);
  const addMedico = useMedicosStore((s) => s.addMedico);

  const medicosFiltrados = useMemo(() => {
    const q = buscar.toLowerCase();
    return medicos
      .filter((m) => {
        const searchable = `${m.nombres} ${m.apellidos} ${m.dni} ${m.cmp} ${m.especialidad}`.toLowerCase();
        const matchBuscar = searchable.includes(q);
        const matchEstado = filtroEstado === 'Todos' || m.estado === filtroEstado;
        return matchBuscar && matchEstado;
      })
      .sort((a, b) => b.id - a.id);
  }, [buscar, filtroEstado, medicos]);

  useEffect(() => {
    if (selectedMedico && !medicosFiltrados.some((m) => m.id === selectedMedico.id)) {
      setSelectedMedico(null);
    }
  }, [medicosFiltrados, selectedMedico]);

  const crearMedico = () => {
    const nombres = nuevoMedico.nombres.trim();
    const apellidos = nuevoMedico.apellidos.trim();
    const dni = nuevoMedico.dni.trim();
    const cmp = nuevoMedico.cmp.trim();
    const especialidad = nuevoMedico.especialidad.trim();
    if (!nombres || !apellidos || !dni || !cmp || !especialidad) return;

    const edadInput = Number.parseInt(nuevoMedico.edad.trim(), 10);
    const edadCalculada = calcularEdadDesdeFecha(nuevoMedico.fechaNacimiento);
    const edadFinal = Number.isFinite(edadInput) ? edadInput : (edadCalculada ?? 0);

    const newId = addMedico({
      nombres,
      apellidos,
      dni,
      cmp,
      especialidad,
      fechaNacimiento: nuevoMedico.fechaNacimiento || '-',
      edad: edadFinal,
      telefono: nuevoMedico.telefono.trim() || '-',
      email: nuevoMedico.email.trim() || '-',
      estado: 'Activo',
    });

    const creado = medicos.find((m) => m.id === newId);
    if (creado) setSelectedMedico(creado);
    setMostrarNuevo(false);
    setNuevoMedico({
      nombres: '',
      apellidos: '',
      dni: '',
      cmp: '',
      especialidad: '',
      fechaNacimiento: '',
      edad: '',
      telefono: '',
      email: '',
    });
  };

  return (
    <div className="space-y-6 scroll-smooth">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Médicos</h1>
          <p className="text-sm text-gray-500 mt-1">Registro del personal médico: especialidad, contacto y estado laboral.</p>
        </div>
        <button
          type="button"
          onClick={() => setMostrarNuevo((v) => !v)}
          className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm shrink-0"
        >
          + Nuevo Médico
        </button>
      </div>

      {mostrarNuevo && (
        <div className="bg-white rounded-2xl border border-green-200 shadow-sm p-5 space-y-4 animate-tab-in">
          <h3 className="text-sm font-semibold text-gray-700">Registrar médico</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input className="rounded-xl border-gray-200 px-3 py-2 text-sm" placeholder="Nombres" value={nuevoMedico.nombres} onChange={(e) => setNuevoMedico({ ...nuevoMedico, nombres: e.target.value })} />
            <input className="rounded-xl border-gray-200 px-3 py-2 text-sm" placeholder="Apellidos" value={nuevoMedico.apellidos} onChange={(e) => setNuevoMedico({ ...nuevoMedico, apellidos: e.target.value })} />
            <input className="rounded-xl border-gray-200 px-3 py-2 text-sm" placeholder="DNI" value={nuevoMedico.dni} onChange={(e) => setNuevoMedico({ ...nuevoMedico, dni: e.target.value })} />
            <input className="rounded-xl border-gray-200 px-3 py-2 text-sm" placeholder="CMP / código" value={nuevoMedico.cmp} onChange={(e) => setNuevoMedico({ ...nuevoMedico, cmp: e.target.value })} />
            <input className="rounded-xl border-gray-200 px-3 py-2 text-sm" placeholder="Especialidad" value={nuevoMedico.especialidad} onChange={(e) => setNuevoMedico({ ...nuevoMedico, especialidad: e.target.value })} />
            <input type="date" className="rounded-xl border-gray-200 px-3 py-2 text-sm" value={nuevoMedico.fechaNacimiento} onChange={(e) => setNuevoMedico({ ...nuevoMedico, fechaNacimiento: e.target.value })} />
            <input className="rounded-xl border-gray-200 px-3 py-2 text-sm" placeholder="Edad" value={nuevoMedico.edad} onChange={(e) => setNuevoMedico({ ...nuevoMedico, edad: e.target.value })} />
            <input className="rounded-xl border-gray-200 px-3 py-2 text-sm" placeholder="Teléfono" value={nuevoMedico.telefono} onChange={(e) => setNuevoMedico({ ...nuevoMedico, telefono: e.target.value })} />
            <input className="rounded-xl border-gray-200 px-3 py-2 text-sm" placeholder="Correo" value={nuevoMedico.email} onChange={(e) => setNuevoMedico({ ...nuevoMedico, email: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMostrarNuevo(false)} className="px-4 py-2 rounded-xl text-sm border border-gray-200 bg-white hover:bg-gray-50">Cancelar</button>
            <button type="button" onClick={crearMedico} className="px-4 py-2 rounded-xl text-sm bg-green-600 text-white hover:bg-green-700">Guardar médico</button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Buscar por nombre, DNI, CMP o especialidad..."
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          className="flex-1 rounded-xl border border-gray-200 px-4 py-2.5 text-sm bg-white"
        />
        <div className="flex items-center gap-2">
          {(['Todos', 'Activo', 'Inactivo'] as const).map((e) => (
            <button
              key={e}
              onClick={() => setFiltroEstado(e)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium ${
                filtroEstado === e ? 'bg-green-600 text-white' : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="max-h-[62vh] overflow-y-auto scroll-smooth">
          <table className="w-full text-sm">
            <thead className="bg-gray-50/80">
              <tr className="text-gray-500 text-xs uppercase tracking-wider">
                <th className="p-4 text-left font-medium">Médico</th>
                <th className="p-4 text-left font-medium">CMP</th>
                <th className="p-4 text-left font-medium">Especialidad</th>
                <th className="p-4 text-left font-medium">Estado</th>
              </tr>
            </thead>
            <tbody>
              {medicosFiltrados.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => setSelectedMedico(m)}
                  className={`border-t border-gray-50 hover:bg-green-50/30 cursor-pointer transition-colors ${selectedMedico?.id === m.id ? 'bg-green-50/50' : ''}`}
                >
                  <td className="p-4">
                    <p className="font-medium text-gray-700">{m.nombres} {m.apellidos}</p>
                    <p className="text-xs text-gray-400">DNI: {m.dni}</p>
                  </td>
                  <td className="p-4 text-gray-600 font-mono">{m.cmp}</td>
                  <td className="p-4 text-gray-600">{m.especialidad}</td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[m.estado]}`}>{m.estado}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 lg:sticky lg:top-6 h-fit">
          {selectedMedico ? (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800">{selectedMedico.nombres} {selectedMedico.apellidos}</h3>
              <p className="text-sm text-gray-600"><span className="font-medium">DNI:</span> {selectedMedico.dni}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">CMP:</span> {selectedMedico.cmp}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">Especialidad:</span> {selectedMedico.especialidad}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">Fecha de nacimiento:</span> {selectedMedico.fechaNacimiento}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">Edad:</span> {selectedMedico.edad} años</p>
              <p className="text-sm text-gray-600"><span className="font-medium">Teléfono:</span> {selectedMedico.telefono}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">Email:</span> {selectedMedico.email}</p>
            </div>
          ) : (
            <p className="text-sm text-gray-400">Selecciona un médico para ver su información.</p>
          )}
        </div>
      </div>
    </div>
  );
}
