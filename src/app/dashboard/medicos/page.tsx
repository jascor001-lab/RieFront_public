'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildMedicoPostPayload, parseMedicosApi } from '@/lib/backendSync';
import { getBackendMedicoBase } from '@/lib/backendOrigin';
import { useMedicosStore, type Medico, type MedicoEstado } from '@/store/useMedicosStore';

type NuevoMedicoForm = {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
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

const formInicial: NuevoMedicoForm = {
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  dni: '',
  cmp: '',
  especialidad: '',
  fechaNacimiento: '',
  edad: '',
  telefono: '',
  email: '',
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

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-gray-600">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20';

export default function MedicosPage() {
  const [buscar, setBuscar] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'Todos' | MedicoEstado>('Todos');
  const [mostrarNuevo, setMostrarNuevo] = useState(false);
  const [selectedMedico, setSelectedMedico] = useState<Medico | null>(null);
  const [nuevoMedico, setNuevoMedico] = useState<NuevoMedicoForm>(formInicial);
  const [cargandoMedicos, setCargandoMedicos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error' | 'info'; texto: string } | null>(null);

  const medicos = useMedicosStore((s) => s.medicos);
  const setMedicos = useMedicosStore((s) => s.setMedicos);
  const addMedico = useMedicosStore((s) => s.addMedico);

  const cargarMedicos = useCallback(async () => {
    setCargandoMedicos(true);
    try {
      let res = await fetch('/api/medico', { method: 'GET', cache: 'no-store' });
      if (res.status === 502) {
        try {
          res = await fetch(getBackendMedicoBase(), { method: 'GET', cache: 'no-store' });
        } catch {
          /* mantener respuesta del proxy */
        }
      }
      if (res.ok) {
        const body = await res.json().catch(() => []);
        setMedicos(parseMedicosApi(body, []));
      }
    } catch {
      /* conservar lista local */
    } finally {
      setCargandoMedicos(false);
    }
  }, [setMedicos]);

  useEffect(() => {
    void cargarMedicos();
  }, [cargarMedicos]);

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

  useEffect(() => {
    if (!nuevoMedico.fechaNacimiento) return;
    const edadCalc = calcularEdadDesdeFecha(nuevoMedico.fechaNacimiento);
    if (edadCalc === null) return;
    setNuevoMedico((prev) => ({
      ...prev,
      edad: prev.edad.trim() ? prev.edad : String(edadCalc),
    }));
  }, [nuevoMedico.fechaNacimiento]);

  const crearMedico = async () => {
    const nombres = nuevoMedico.nombres.trim();
    const apellidoPaterno = nuevoMedico.apellidoPaterno.trim();
    const apellidoMaterno = nuevoMedico.apellidoMaterno.trim();
    const apellidos = [apellidoPaterno, apellidoMaterno].filter(Boolean).join(' ').trim();
    const dni = nuevoMedico.dni.trim();
    const cmp = nuevoMedico.cmp.trim();
    const especialidad = nuevoMedico.especialidad.trim();

    if (!nombres || !apellidoPaterno || !dni || !cmp || !especialidad) {
      setMensaje({
        tipo: 'error',
        texto: 'Completa los campos obligatorios: nombres, apellido paterno, DNI, CMP y especialidad.',
      });
      return;
    }

    const edadInput = Number.parseInt(nuevoMedico.edad.trim(), 10);
    const edadCalculada = calcularEdadDesdeFecha(nuevoMedico.fechaNacimiento);
    const edadFinal = Number.isFinite(edadInput) ? edadInput : (edadCalculada ?? 0);

    const datosLocal = {
      nombres,
      apellidos,
      dni,
      cmp,
      especialidad,
      fechaNacimiento: nuevoMedico.fechaNacimiento || '-',
      edad: edadFinal,
      telefono: nuevoMedico.telefono.trim() || '-',
      email: nuevoMedico.email.trim() || '-',
      estado: 'Activo' as const,
    };

    const payload = buildMedicoPostPayload({
      nombres,
      apellidoPaterno,
      apellidoMaterno,
      dni,
      cmp,
      especialidad,
      fechaNacimiento: nuevoMedico.fechaNacimiento,
      edad: edadFinal,
      telefono: nuevoMedico.telefono.trim(),
      email: nuevoMedico.email.trim(),
    });

    setGuardando(true);
    setMensaje({ tipo: 'info', texto: 'Guardando médico en el servidor...' });

    let guardadoEnBd = false;
    try {
      let res = await fetch('/api/medico', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status === 502) {
        try {
          res = await fetch(getBackendMedicoBase(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        } catch {
          /* mantener respuesta del proxy */
        }
      }

      if (res.ok || res.status === 201) {
        guardadoEnBd = true;
        await cargarMedicos();
        const lista = useMedicosStore.getState().medicos;
        const creado =
          lista.find((m) => m.dni.replace(/\D/g, '') === dni.replace(/\D/g, '')) ?? null;
        if (creado) setSelectedMedico(creado);
      } else if (res.status !== 404) {
        const errJson = await res.json().catch(() => ({}));
        const msg =
          typeof (errJson as { message?: string })?.message === 'string'
            ? (errJson as { message: string }).message
            : `No se pudo guardar en BD (código ${res.status}).`;
        throw new Error(msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al conectar con el servidor.';
      if (!guardadoEnBd) {
        const newId = addMedico(datosLocal);
        const creado = useMedicosStore.getState().medicos.find((m) => m.id === newId) ?? null;
        if (creado) setSelectedMedico(creado);
        setMensaje({
          tipo: 'error',
          texto: `${msg} El médico se guardó solo en esta sesión (local).`,
        });
        setMostrarNuevo(false);
        setNuevoMedico(formInicial);
        setGuardando(false);
        return;
      }
    }

    if (!guardadoEnBd) {
      const newId = addMedico(datosLocal);
      const creado = useMedicosStore.getState().medicos.find((m) => m.id === newId) ?? null;
      if (creado) setSelectedMedico(creado);
      setMensaje({
        tipo: 'ok',
        texto: 'Médico registrado localmente. Cuando el backend exponga POST /api/medico, se sincronizará automáticamente.',
      });
    } else {
      setMensaje({ tipo: 'ok', texto: 'Médico registrado correctamente en la base de datos.' });
    }

    setMostrarNuevo(false);
    setNuevoMedico(formInicial);
    setGuardando(false);
  };

  return (
    <div className="space-y-6 scroll-smooth">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Médicos</h1>
          <p className="text-sm text-gray-500 mt-1">
            Registro del personal médico vinculado al backend (<code className="text-xs">GET/POST /api/medico</code>).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setMostrarNuevo((v) => {
              const abrir = !v;
              if (abrir) void cargarMedicos();
              return abrir;
            });
            setMensaje(null);
          }}
          className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors shadow-sm shrink-0"
        >
          + Nuevo Médico
        </button>
      </div>

      {mensaje && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            mensaje.tipo === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : mensaje.tipo === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-blue-50 border-blue-200 text-blue-700'
          }`}
        >
          {mensaje.texto}
        </div>
      )}

      {mostrarNuevo && (
        <div className="bg-white rounded-2xl border border-green-200 shadow-sm p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-gray-800">Registrar nuevo médico</h3>
            <p className="text-xs text-gray-500 mt-1">
              Lista actualizada desde <strong>GET /api/medico</strong>. Al guardar se usa{' '}
              <strong>POST /api/medico</strong>. Campos con asterisco son obligatorios.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Nombres" required>
              <input
                className={inputClass}
                value={nuevoMedico.nombres}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, nombres: e.target.value })}
                placeholder="Ej: Andrea"
              />
            </Field>
            <Field label="Apellido paterno" required>
              <input
                className={inputClass}
                value={nuevoMedico.apellidoPaterno}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, apellidoPaterno: e.target.value })}
                placeholder="Ej: García"
              />
            </Field>
            <Field label="Apellido materno">
              <input
                className={inputClass}
                value={nuevoMedico.apellidoMaterno}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, apellidoMaterno: e.target.value })}
                placeholder="Ej: López"
              />
            </Field>
            <Field label="DNI" required>
              <input
                className={inputClass}
                value={nuevoMedico.dni}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, dni: e.target.value })}
                placeholder="8 dígitos"
              />
            </Field>
            <Field label="CMP / Código colegiatura" required>
              <input
                className={inputClass}
                value={nuevoMedico.cmp}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, cmp: e.target.value })}
                placeholder="Ej: MED-004"
              />
            </Field>
            <Field label="Especialidad" required>
              <input
                className={inputClass}
                value={nuevoMedico.especialidad}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, especialidad: e.target.value })}
                placeholder="Ej: Neurología"
              />
            </Field>
            <Field label="Fecha de nacimiento">
              <input
                type="date"
                className={inputClass}
                value={nuevoMedico.fechaNacimiento}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, fechaNacimiento: e.target.value })}
              />
            </Field>
            <Field label="Edad">
              <input
                className={inputClass}
                value={nuevoMedico.edad}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, edad: e.target.value })}
                placeholder="Se calcula con la fecha"
              />
            </Field>
            <Field label="Teléfono">
              <input
                className={inputClass}
                value={nuevoMedico.telefono}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, telefono: e.target.value })}
                placeholder="Ej: 96048870"
              />
            </Field>
            <Field label="Correo electrónico">
              <input
                type="email"
                className={inputClass}
                value={nuevoMedico.email}
                onChange={(e) => setNuevoMedico({ ...nuevoMedico, email: e.target.value })}
                placeholder="correo@ejemplo.com"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setMostrarNuevo(false);
                setNuevoMedico(formInicial);
              }}
              disabled={guardando}
              className="px-4 py-2 rounded-xl text-sm border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void crearMedico()}
              disabled={guardando}
              className="px-4 py-2 rounded-xl text-sm bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
            >
              {guardando ? 'Guardando...' : 'Guardar médico'}
            </button>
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
          <div className="px-4 py-2 border-b border-gray-50 flex items-center justify-between text-xs text-gray-500">
            <span>
              {cargandoMedicos
                ? 'Sincronizando con el backend...'
                : `${medicosFiltrados.length} médico(s) en el listado`}
            </span>
            <button
              type="button"
              onClick={() => void cargarMedicos()}
              disabled={cargandoMedicos}
              className="text-green-700 font-medium hover:underline disabled:opacity-50"
            >
              Actualizar
            </button>
          </div>
          <div className="max-h-[62vh] overflow-y-auto scroll-smooth">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80 sticky top-0 z-10">
                <tr className="text-gray-500 text-xs uppercase tracking-wider">
                  <th className="p-4 text-left font-medium">Médico</th>
                  <th className="p-4 text-left font-medium">CMP</th>
                  <th className="p-4 text-left font-medium">Especialidad</th>
                  <th className="p-4 text-left font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {medicosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-gray-400">
                      {cargandoMedicos ? 'Cargando médicos...' : 'No hay médicos que coincidan con el filtro.'}
                    </td>
                  </tr>
                ) : (
                  medicosFiltrados.map((m) => (
                    <tr
                      key={m.backendId ?? `med-${m.id}`}
                      onClick={() => setSelectedMedico(m)}
                      className={`border-t border-gray-50 hover:bg-green-50/30 cursor-pointer transition-colors ${
                        selectedMedico?.id === m.id ? 'bg-green-50/50' : ''
                      }`}
                    >
                      <td className="p-4">
                        <p className="font-medium text-gray-700">
                          {m.nombres} {m.apellidos}
                        </p>
                        <p className="text-xs text-gray-400">DNI: {m.dni}</p>
                      </td>
                      <td className="p-4 text-gray-600 font-mono">{m.cmp}</td>
                      <td className="p-4 text-gray-600">{m.especialidad}</td>
                      <td className="p-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${estadoStyles[m.estado]}`}>
                          {m.estado}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 lg:sticky lg:top-6 h-fit">
          {selectedMedico ? (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800">
                {selectedMedico.nombres} {selectedMedico.apellidos}
              </h3>
              <p className="text-sm text-gray-600">
                <span className="font-medium">DNI:</span> {selectedMedico.dni}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">CMP:</span> {selectedMedico.cmp}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">Especialidad:</span> {selectedMedico.especialidad}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">Fecha de nacimiento:</span> {selectedMedico.fechaNacimiento}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">Edad:</span> {selectedMedico.edad} años
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">Teléfono:</span> {selectedMedico.telefono}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">Email:</span> {selectedMedico.email}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">Estado:</span>{' '}
                <span className={`px-2 py-0.5 rounded-full text-xs ${estadoStyles[selectedMedico.estado]}`}>
                  {selectedMedico.estado}
                </span>
              </p>
            </div>
          ) : (
            <p className="text-sm text-gray-400">Selecciona un médico para ver su información.</p>
          )}
        </div>
      </div>
    </div>
  );
}
