'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useHistoriasStore } from '@/store/useHistoriasStore';
import { useCitasStore } from '@/store/useCitasStore';
import {
  filtrarEvolucionesPersistidasEnBd,
  normalizarCodigoEvolucion,
  parsearListaEvolucionApi,
  type EvolucionApiItem,
} from '@/lib/evolucionBd';
import {
  consultarAdmisionPaciente,
  datosAdmisionParaFormulario,
  extraerCodigoTipoDocDeRow,
  extraerTipoDocIdDeRow,
  filasDesdeRespuestaListado,
} from '@/lib/tipoDocumento';

type AdmisionApi = Record<string, unknown>;
type RegistroInicialApi = Record<string, unknown>;

function dniNorm(raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '').trim();
}

function text(v: unknown): string {
  return String(v ?? '').trim();
}

function first(...values: unknown[]): string {
  for (const v of values) {
    const t = text(v);
    if (t) return t;
  }
  return '-';
}

function unidadSiNumero(valor: string, unidad: string): string {
  if (!valor || valor === '-') return '-';
  if (/^\d+([.,]\d+)?$/.test(valor)) return `${valor} ${unidad}`;
  return valor;
}

function extractRegistroInicial(body: unknown): RegistroInicialApi | null {
  if (!body) return null;
  if (Array.isArray(body)) {
    const firstObj = body.find((x) => x && typeof x === 'object' && !Array.isArray(x));
    return (firstObj as RegistroInicialApi) || null;
  }
  if (typeof body === 'object') {
    const o = body as Record<string, unknown>;
    if (o.data && typeof o.data === 'object' && !Array.isArray(o.data)) return o.data as RegistroInicialApi;
    return o as RegistroInicialApi;
  }
  return null;
}

function Campo({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  if (!valor || valor === '-') return null;
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{etiqueta}</dt>
      <dd className="mt-0.5 text-sm font-medium text-gray-800 break-words">{valor}</dd>
    </div>
  );
}

function GridCampos({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</dl>;
}

function SeccionCard({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="mb-4 border-b border-gray-100 pb-2 text-sm font-semibold text-gray-800">{titulo}</h2>
      {children}
    </section>
  );
}

export default function HistoriaPacientePage() {
  const params = useParams<{ id: string }>();
  const routeKey = String(params?.id ?? '').trim();
  const routeDni = dniNorm(routeKey);
  const isNumericKey = /^\d+$/.test(routeKey);
  const historiaId = isNumericKey ? Number.parseInt(routeKey, 10) : NaN;
  const historias = useHistoriasStore((s) => s.historias);
  const citas = useCitasStore((s) => s.citas);
  const historiaById = Number.isFinite(historiaId) ? (historias.find((h) => h.id === historiaId) ?? null) : null;
  const historiaByDni = routeDni ? (historias.find((h) => dniNorm(h.dni) === routeDni) ?? null) : null;
  const historia = historiaByDni ?? historiaById;
  const dni = historia?.dni?.trim() || routeDni;

  const [admision, setAdmision] = useState<AdmisionApi | null>(null);
  const [pacienteBackend, setPacienteBackend] = useState<Record<string, unknown> | null>(null);
  const [registroInicial, setRegistroInicial] = useState<RegistroInicialApi | null>(null);
  const [evoluciones, setEvoluciones] = useState<EvolucionApiItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!dni) return;
    let cancelled = false;
    setLoading(true);

    const run = async () => {
      try {
        const [admRes, pacRes, registroRes, evoRes] = await Promise.all([
          fetch('/api/admision', { method: 'GET', cache: 'no-store' }),
          fetch('/api/paciente', { method: 'GET', cache: 'no-store' }),
          fetch(`/api/seguimiento/registro-inicial/dni/${encodeURIComponent(dni)}`, {
            method: 'GET',
            cache: 'no-store',
          }),
          fetch(`/api/evolucion-clinica/dni/${encodeURIComponent(dni)}`, { method: 'GET', cache: 'no-store' }),
        ]);

        let pacienteRow: Record<string, unknown> | null = null;
        if (!cancelled && pacRes.ok) {
          const body = await pacRes.json().catch(() => []);
          const rows = filasDesdeRespuestaListado(body);
          pacienteRow =
            rows.find((row) => dniNorm(row.numero_documento ?? row.dni) === dniNorm(dni)) ?? null;
          setPacienteBackend(pacienteRow);
        }

        if (!cancelled && admRes.ok) {
          const body = await admRes.json().catch(() => []);
          const rows = Array.isArray(body)
            ? body.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
            : [];
          let match = rows.find((row) => dniNorm(row.dni ?? row.numero_documento) === dniNorm(dni)) ?? null;
          if (!match) {
            const codigoDoc =
              extraerCodigoTipoDocDeRow(pacienteRow) ||
              (historia?.tipoDocumento ? historia.tipoDocumento.toUpperCase() : 'DNI');
            const tipoId =
              extraerTipoDocIdDeRow(pacienteRow) ?? (codigoDoc === 'DNI' ? 1 : 0);
            const consulta = await consultarAdmisionPaciente(codigoDoc, dni, tipoId);
            if (consulta.adm.exists && consulta.adm.data) {
              match = consulta.adm.data;
            }
          }
          setAdmision(match);
        }

        if (!cancelled && registroRes.ok) {
          const body = await registroRes.json().catch(() => null);
          setRegistroInicial(extractRegistroInicial(body));
        }

        if (!cancelled && evoRes.ok) {
          const body = await evoRes.json().catch(() => []);
          const parsed = filtrarEvolucionesPersistidasEnBd(parsearListaEvolucionApi(body))
            .filter((ev) => dniNorm(ev.dni_paciente) === dniNorm(dni));
          const byEv = new Map<string, EvolucionApiItem>();
          for (const ev of parsed) {
            const code =
              normalizarCodigoEvolucion(ev.id_evolucion) ??
              normalizarCodigoEvolucion(String(ev.id ?? '')) ??
              '';
            if (!code) continue;
            const prev = byEv.get(code);
            if (!prev) byEv.set(code, ev);
            else {
              const p = prev.fecha_hora ? new Date(prev.fecha_hora).getTime() : 0;
              const c = ev.fecha_hora ? new Date(ev.fecha_hora).getTime() : 0;
              if (c >= p) byEv.set(code, ev);
            }
          }
          const unique = Array.from(byEv.values()).sort((a, b) => {
            const ta = a.fecha_hora ? new Date(a.fecha_hora).getTime() : 0;
            const tb = b.fecha_hora ? new Date(b.fecha_hora).getTime() : 0;
            return tb - ta;
          });
          setEvoluciones(unique);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [dni]);

  const citasPaciente = useMemo(() => {
    if (!dni) return [];
    return citas
      .filter((c) => dniNorm(c.dni) === dniNorm(dni))
      .sort((a, b) => {
        const fa = Date.parse((a.fecha || '').split('/').reverse().join('-')) || 0;
        const fb = Date.parse((b.fecha || '').split('/').reverse().join('-')) || 0;
        if (fa !== fb) return fb - fa;
        return b.hora.localeCompare(a.hora);
      });
  }, [citas, dni]);

  const datosPersonales = useMemo(() => {
    const fuente = pacienteBackend ?? admision;
    if (!fuente) return null;
    return datosAdmisionParaFormulario(fuente);
  }, [pacienteBackend, admision]);

  const nombreDesdeAdmision = useMemo(() => {
    if (!datosPersonales) return '';
    return [datosPersonales.nombrePaciente, datosPersonales.apellidoPaterno, datosPersonales.apellidoMaterno]
      .filter(Boolean)
      .join(' ')
      .trim();
  }, [datosPersonales]);

  const nombrePaciente = historia?.paciente || nombreDesdeAdmision || (dni ? `Paciente ${dni}` : 'Paciente');
  const tipoDocumentoPaciente = useMemo(() => {
    return (
      extraerCodigoTipoDocDeRow(pacienteBackend) ||
      extraerCodigoTipoDocDeRow(admision as Record<string, unknown> | null) ||
      (historia?.tipoDocumento || 'DNI').toUpperCase()
    );
  }, [pacienteBackend, admision, historia?.tipoDocumento]);
  const estadoPaciente = historia?.estado || 'Activa';
  const codigoHistoria = first(historia?.codigo, evoluciones[0]?.codigo_historia, '-');
  const fechaIngreso = first(historia?.fechaIngreso, admision?.fecha, admision?.fecha_admision, '-');
  const medicoActual = first(
    evoluciones[0]?.medico_id,
    evoluciones[0]?.medico,
    historia?.terapeuta,
    registroInicial?.doctor_especialista,
    'Sin asignar'
  );

  if (!dni) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <p className="text-gray-600">No se encontró un documento válido para consultar el historial.</p>
        <Link href="/dashboard/pacientes" className="mt-3 inline-block text-green-700 hover:underline">
          Volver a Pacientes
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/dashboard/pacientes"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-green-700 transition-colors hover:text-green-900"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Volver a Pacientes
          </Link>
          <h1 className="text-2xl font-bold text-gray-800">{nombrePaciente}</h1>
          <p className="text-sm text-gray-500">
            {tipoDocumentoPaciente}: {dni}
            {loading ? ' · Actualizando…' : ''}
          </p>
          <p className="text-xs text-gray-400 max-w-xl">
            Datos leídos del backend (admisión, paciente y seguimiento). Para registrar o cambiar información use{' '}
            <Link
              href={`/dashboard/historias-clinicas/nueva?dni=${encodeURIComponent(dni)}`}
              className="font-medium text-green-700 hover:underline"
            >
              Seguimiento clínico
            </Link>
            .
          </p>
        </div>
        <span className="shrink-0 self-start rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
          {estadoPaciente}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-400">Historia clínica</p>
          <p className="mt-1 font-semibold text-gray-800">{codigoHistoria}</p>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-400">Fecha de ingreso</p>
          <p className="mt-1 font-semibold text-gray-800">{fechaIngreso}</p>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-400">Médico actual</p>
          <p className="mt-1 font-semibold text-gray-800">{medicoActual}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <SeccionCard titulo="Datos personales y contacto">
            <GridCampos>
              <Campo etiqueta="Nombres" valor={first(datosPersonales?.nombrePaciente, admision?.name)} />
              <Campo
                etiqueta="Apellidos"
                valor={
                  [datosPersonales?.apellidoPaterno, datosPersonales?.apellidoMaterno].filter(Boolean).join(' ') ||
                  first(admision?.lastname, admision?.apellido_paterno, admision?.apellido_materno)
                }
              />
              <Campo
                etiqueta="Edad"
                valor={`${first(datosPersonales?.edad, admision?.age, historia?.edad)} años`}
              />
              <Campo
                etiqueta="Género"
                valor={first(datosPersonales?.genero, admision?.genero, historia?.genero)}
              />
              <Campo
                etiqueta="Fecha de nacimiento"
                valor={
                  datosPersonales?.fechaNacimiento
                    ? datosPersonales.fechaNacimiento.split('-').reverse().join('/')
                    : first(admision?.birthdate)
                }
              />
              <Campo
                etiqueta="Teléfono"
                valor={first(datosPersonales?.telefono, admision?.phone, historia?.telefono)}
              />
              <Campo
                etiqueta="Correo"
                valor={first(datosPersonales?.email, admision?.email, historia?.email)}
              />
              <Campo
                etiqueta="Dirección"
                valor={first(datosPersonales?.direccion, admision?.addres, admision?.address, historia?.distrito)}
              />
            </GridCampos>
          </SeccionCard>

          <SeccionCard titulo="Seguimiento clínico — Consulta">
            {!registroInicial && !loading ? (
              <p className="text-sm text-gray-400">No hay consulta registrada para este paciente.</p>
            ) : (
              <>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-3">Signos vitales</p>
                <GridCampos>
                  <Campo etiqueta="Peso" valor={unidadSiNumero(first(registroInicial?.peso, registroInicial?.peso_kg), 'kg')} />
                  <Campo etiqueta="Talla" valor={unidadSiNumero(first(registroInicial?.talla, registroInicial?.talla_m), 'm')} />
                  <Campo etiqueta="Temperatura" valor={unidadSiNumero(first(registroInicial?.temperatura, registroInicial?.temperatura_c), '°C')} />
                  <Campo etiqueta="IMC" valor={first(registroInicial?.imc)} />
                </GridCampos>
                <p className="text-xs font-semibold text-gray-500 uppercase mt-6 mb-3">Antecedentes</p>
                <GridCampos>
                  <Campo
                    etiqueta="Motivo de consulta"
                    valor={first(
                      registroInicial?.motivoconsulta,
                      registroInicial?.motivo_consulta,
                      registroInicial?.motivo,
                      registroInicial?.condicioninmunologica,
                      registroInicial?.condicion_inmunologica
                    )}
                  />
                  <Campo
                    etiqueta="Tipo de alergia"
                    valor={first(
                      registroInicial?.tipo_alergia,
                      Array.isArray(registroInicial?.medic_adminis_antes)
                        ? (registroInicial!.medic_adminis_antes as string[])
                            .map(String)
                            .find((line) => /^Tipo de alergia:/i.test(line))
                            ?.replace(/^Tipo de alergia:\s*/i, '')
                        : ''
                    )}
                  />
                  <Campo
                    etiqueta="Medicamentos administrados regularmente"
                    valor={first(
                      registroInicial?.medicamentos,
                      Array.isArray(registroInicial?.medic_adminis_antes)
                        ? (registroInicial!.medic_adminis_antes as string[]).join('\n')
                        : ''
                    )}
                  />
                </GridCampos>
              </>
            )}
          </SeccionCard>

          <SeccionCard titulo={`Evolución clínica${evoluciones.length > 0 ? ` (${evoluciones.length})` : ''}`}>
            {evoluciones.length === 0 ? (
              <p className="text-sm text-gray-400">Sin evoluciones registradas para este {tipoDocumentoPaciente}.</p>
            ) : (
              <div className="space-y-4">
                {evoluciones.map((ev) => (
                  <article
                    key={`${ev.id}-${ev.id_evolucion}`}
                    className="rounded-xl border border-gray-100 bg-gray-50/80 p-4"
                  >
                    <header className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
                      <span className="font-mono text-sm font-semibold text-green-800">
                        {normalizarCodigoEvolucion(ev.id_evolucion) || ev.id_evolucion || 'EV'}
                      </span>
                      <span className="text-xs text-gray-500">{first(ev.fecha_hora)}</span>
                    </header>
                    <GridCampos>
                      <Campo etiqueta="Médico" valor={first(ev.medico_id, ev.medico)} />
                      <Campo etiqueta="Tipo de atención" valor={first(ev.tipo_atencion, ev.tipoAtencion)} />
                      <Campo etiqueta="Área / especialidad" valor={first(ev.area_procedencia, ev.areaProcedencia)} />
                      <Campo etiqueta="Síntomas" valor={first(ev.sintomas, ev.subjetivo)} />
                      <Campo etiqueta="Hallazgos" valor={first(ev.hallazgos, ev.objetivo)} />
                      <Campo etiqueta="Diagnóstico" valor={first(ev.diagnostico, ev.evaluacion)} />
                      <Campo etiqueta="Tratamiento / plan" valor={first(ev.tratamiento, ev.plan)} />
                      <Campo etiqueta="Observaciones" valor={first(ev.observaciones)} />
                    </GridCampos>
                  </article>
                ))}
              </div>
            )}
          </SeccionCard>
        </div>

        <div className="space-y-6 xl:col-span-1">
          <SeccionCard titulo={`Citas${citasPaciente.length > 0 ? ` (${citasPaciente.length})` : ''}`}>
            {citasPaciente.length === 0 ? (
              <p className="text-sm text-gray-400">No hay citas registradas para este paciente.</p>
            ) : (
              <div className="space-y-2">
                {citasPaciente.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-gray-800">
                        {c.fecha} · {c.hora}
                      </p>
                      <p className="text-xs text-gray-500">{c.areaClinica}</p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-gray-600 ring-1 ring-gray-200">
                      {c.estado}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SeccionCard>

        </div>
      </div>
    </div>
  );
}
