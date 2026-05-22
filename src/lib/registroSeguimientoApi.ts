/** @deprecated Use `@/lib/consultaApi` — reexportado por compatibilidad. */
export {
  cargarEvaluacionPorDni,
  cargarEvaluacionPorPacienteId,
  cargarRegistroSeguimientoPorDni,
  evaluacionSeguimientoVacio,
  guardarEvaluacionEnBd,
  guardarRegistroSeguimientoEnBd,
  inicializarFormularioConsultaNueva,
  resolverPacienteIdPorDni,
  type GuardarEvaluacionOptions,
} from '@/lib/consultaApi';

export {
  evaluacionSeguimientoVacio as registroSeguimientoVacio,
  type EvaluacionSeguimientoInput,
  type RegistroSeguimientoInput,
} from '@/lib/consultaBd';
