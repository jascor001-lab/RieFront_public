'use client';

import {
  etiquetaEstadoProgramaTerapia,
  normalizarEstadoProgramaTerapia,
} from '@/lib/catalogoProgramaTerapia';
import {
  resumenProgramaTerapia,
  type ResumenProgramaTerapia,
} from '@/lib/programaTerapiaResumen';
import {
  programaTerapiaEstaEfectivamenteActivo,
  type ProgramaTerapia,
} from '@/lib/programaTerapia';

type Modo = 'seleccion' | 'gestion';

type Props = {
  programas: ProgramaTerapia[];
  modo?: Modo;
  /** Modo selección: id del programa elegido. */
  selectedId?: string;
  /** Modo gestión: id del registro en edición. */
  editandoId?: string | null;
  disabled?: boolean;
  titulo?: string;
  onSelect?: (prog: ProgramaTerapia) => void;
  onEditar?: (prog: ProgramaTerapia) => void;
  onCambiarEstado?: (id: string) => void;
};

function ItemEtapas({ etapas }: { etapas: ResumenProgramaTerapia['etapas'] }) {
  return (
    <p className="text-xs text-gray-500 mt-0.5 flex flex-wrap gap-x-2">
      <span className={etapas.especialidad ? 'text-green-700' : 'text-gray-400'}>
        Esp. {etapas.especialidad ? '✓' : '○'}
      </span>
      <span className={etapas.terapia ? 'text-green-700' : 'text-gray-400'}>
        Ter. {etapas.terapia ? '✓' : '○'}
      </span>
      <span className={etapas.horario ? 'text-green-700' : 'text-gray-400'}>
        Hor. {etapas.horario ? '✓' : '○'}
      </span>
    </p>
  );
}

function LineaResumen({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <p className="text-xs text-gray-600 leading-snug">
      <span className="font-medium text-gray-700">{label}:</span> {value}
    </p>
  );
}

/** Vista corta para el plan de intervención del expediente. */
function ItemContenidoCorto({ r }: { r: ResumenProgramaTerapia }) {
  const fechaHora = [r.fechaTexto, r.horaTexto].filter(Boolean).join(' · ');

  return (
    <div className="space-y-0.5">
      <LineaResumen label="Especialidad" value={r.especialidad} />
      <LineaResumen label="Terapia" value={r.terapia} />
      <LineaResumen label="Terapeuta" value={r.terapeuta} />
      <LineaResumen label="Días" value={r.diasTexto} />
      <LineaResumen label="Fecha y hora" value={fechaHora} />
      {!r.diasTexto && !fechaHora && !r.etapas.horario ? (
        <p className="text-xs text-gray-400">Sin horario</p>
      ) : null}
    </div>
  );
}

/** Vista completa para gestión en Terapias y Especialidades. */
function ItemContenido({ r }: { r: ResumenProgramaTerapia }) {
  const fechaHora = [r.fechaTexto, r.horaTexto].filter(Boolean).join(' · ');

  return (
    <>
      <p className="font-semibold text-gray-800 flex flex-wrap items-center gap-2">
        <span>{r.titulo}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
            normalizarEstadoProgramaTerapia(r.estadoPrograma) === 'activo'
              ? 'bg-green-100 text-green-800'
              : 'bg-gray-200 text-gray-600'
          }`}
        >
          {etiquetaEstadoProgramaTerapia(r.estadoPrograma)}
        </span>
        {!r.listoExpediente ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
            Incompleto
          </span>
        ) : null}
      </p>
      <ItemEtapas etapas={r.etapas} />
      <LineaResumen label="Especialidad" value={r.especialidad} />
      <LineaResumen label="Terapia" value={r.terapia} />
      <LineaResumen label="Terapeuta" value={r.terapeuta} />
      <LineaResumen label="Días" value={r.diasTexto} />
      <LineaResumen
        label="Fecha y hora"
        value={fechaHora || (r.etapas.horario ? '' : 'Sin horario')}
      />
    </>
  );
}

export function ProgramasTerapiaRegistroLista({
  programas,
  modo = 'gestion',
  selectedId = '',
  editandoId = null,
  disabled = false,
  titulo = 'Registros',
  onSelect,
  onEditar,
  onCambiarEstado,
}: Props) {
  if (programas.length === 0) {
    return (
      <p className="text-sm text-gray-500 rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center">
        No hay programas registrados. Créelos en Terapias y Especialidades.
      </p>
    );
  }

  const ordenados = [...programas].sort(
    (a, b) => new Date(b.actualizadoEn).getTime() - new Date(a.actualizadoEn).getTime()
  );

  return (
    <section className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <h2 className="text-sm font-bold uppercase tracking-wide text-gray-700 px-4 py-3 border-b border-gray-100 bg-gray-50/80">
        {titulo} ({programas.length})
      </h2>
      <ul className="divide-y divide-gray-100 max-h-[min(52vh,28rem)] overflow-y-auto">
        {ordenados.map((prog) => {
          const r = resumenProgramaTerapia(prog);
          const estaActivo = programaTerapiaEstaEfectivamenteActivo(prog);
          const activoGestion = modo === 'gestion' && prog.id === editandoId;
          const seleccionado = modo === 'seleccion' && prog.id === selectedId;

          return (
            <li
              key={prog.id}
              className={`${
                seleccionado || activoGestion ? 'bg-green-50/70 ring-1 ring-inset ring-green-200' : ''
              }`}
            >
              {modo === 'seleccion' ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect?.(prog)}
                  className="w-full text-left px-4 py-3 hover:bg-green-50/50 disabled:opacity-50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                        seleccionado
                          ? 'border-green-600 bg-green-600'
                          : 'border-gray-300 bg-white'
                      }`}
                      aria-hidden
                    >
                      {seleccionado ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      ) : null}
                    </span>
                    <div className="min-w-0 flex-1">
                      <ItemContenidoCorto r={r} />
                    </div>
                  </div>
                </button>
              ) : (
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                    !estaActivo ? 'bg-gray-50/80 opacity-90' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <ItemContenido r={r} />
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      disabled={disabled || activoGestion}
                      onClick={() => onEditar?.(prog)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        activoGestion
                          ? 'border-green-300 bg-green-100 text-green-900 cursor-default'
                          : 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100'
                      }`}
                    >
                      {activoGestion ? 'Editando' : 'Editar'}
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onCambiarEstado?.(prog.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                        estaActivo
                          ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          : 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100'
                      }`}
                    >
                      {estaActivo ? 'Inactivar' : 'Activar'}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
