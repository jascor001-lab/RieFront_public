/**
 * Generación de PDF de Historia Clínica + Evoluciones.
 * Usa jspdf en cliente y opcionalmente sube el archivo en base64 a la BD.
 */
import { jsPDF } from 'jspdf';
import type { HistoriaClinica } from '@/store/useHistoriasStore';
import type { EvolucionApiItem } from '@/lib/evolucionBd';
import { normalizarCodigoEvolucion } from '@/lib/evolucionBd';

export type GenerarPdfOpciones = {
  historia: HistoriaClinica;
  evoluciones: EvolucionApiItem[];
  /** Si se pasa, solo se incluye esa evolución (descarga por diagnóstico). */
  soloEvolucionId?: string | null;
};

const MARGIN_X = 14;
const MARGIN_TOP = 18;
const PAGE_HEIGHT_A4 = 297;
const PAGE_WIDTH_A4 = 210;
const FONT_SIZE_TITLE = 16;
const FONT_SIZE_SECTION = 12;
const FONT_SIZE_BODY = 10;
const FONT_SIZE_SMALL = 9;
const LINE_HEIGHT = 5.2;

function ensureSpace(doc: jsPDF, y: number, needed = LINE_HEIGHT * 2): number {
  if (y + needed > PAGE_HEIGHT_A4 - 18) {
    doc.addPage();
    return MARGIN_TOP;
  }
  return y;
}

function toStr(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return String(value);
  } catch {
    return '';
  }
}

function writeKeyValue(doc: jsPDF, label: string, value: unknown, y: number): number {
  const text = toStr(value).trim();
  if (!text || text === '-') return y;
  y = ensureSpace(doc, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(FONT_SIZE_BODY);
  const labelText = `${label}: `;
  doc.text(labelText, MARGIN_X, y);
  const labelWidth = doc.getTextWidth(labelText);
  doc.setFont('helvetica', 'normal');
  const valueLines = doc.splitTextToSize(text, PAGE_WIDTH_A4 - MARGIN_X * 2 - labelWidth) as string[];
  if (valueLines.length === 0) return y + LINE_HEIGHT;
  doc.text(valueLines[0], MARGIN_X + labelWidth, y);
  y += LINE_HEIGHT;
  for (let i = 1; i < valueLines.length; i++) {
    y = ensureSpace(doc, y);
    doc.text(valueLines[i], MARGIN_X + labelWidth, y);
    y += LINE_HEIGHT;
  }
  return y;
}

function writeSectionTitle(doc: jsPDF, title: string, y: number): number {
  y = ensureSpace(doc, y, LINE_HEIGHT * 3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(FONT_SIZE_SECTION);
  doc.setTextColor(15, 118, 110);
  doc.text(title, MARGIN_X, y);
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.4);
  doc.line(MARGIN_X, y + 1.5, PAGE_WIDTH_A4 - MARGIN_X, y + 1.5);
  doc.setTextColor(40, 40, 40);
  return y + LINE_HEIGHT + 2;
}

/** Si el texto fue acumulado por `fusionarTextoCampo` (separador "\n\n---\n"),
 *  toma solo la última versión registrada. */
function obtenerUltimaVersion(text: string): string {
  if (!text) return '';
  const partes = text.split(/\n\n---\n/);
  return (partes[partes.length - 1] ?? '').trim();
}

/** Escribe un bloque "Clave: Valor" a partir de un texto multilinea ya saneado. */
function escribirLineasClaveValor(doc: jsPDF, raw: unknown, y: number): number {
  const ultima = obtenerUltimaVersion(toStr(raw));
  if (!ultima) return y;
  const yaImpresas = new Set<string>();
  for (const linea of ultima.split('\n')) {
    const t = linea.trim();
    if (!t) continue;
    // Marcadores tipo "[Registro]" usados para etiquetar el bloque: se omiten.
    if (t.startsWith('[') && t.endsWith(']')) continue;
    const idx = t.indexOf(':');
    if (idx === -1) continue;
    const k = t.slice(0, idx).trim();
    const v = t.slice(idx + 1).trim();
    if (!k || !v) continue;
    const dedupKey = `${k.toLowerCase()}=${v.toLowerCase()}`;
    if (yaImpresas.has(dedupKey)) continue;
    yaImpresas.add(dedupKey);
    y = writeKeyValue(doc, k, v, y);
  }
  return y;
}

function fechaLegible(raw: unknown): string {
  const s = toStr(raw).trim();
  if (!s) return '';
  const m = s.match(/(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (m) return `${m[1]} ${m[2]}`;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleString('es-PE');
}

function buildEncabezado(doc: jsPDF, historia: HistoriaClinica, totalEv: number, soloEv?: string | null): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(FONT_SIZE_TITLE);
  doc.setTextColor(20, 83, 45);
  doc.text('Historia Clínica · Resumen Médico', MARGIN_X, MARGIN_TOP);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONT_SIZE_SMALL);
  doc.setTextColor(80, 80, 80);
  const generadoEn = new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' });
  doc.text(`Generado el ${generadoEn}`, PAGE_WIDTH_A4 - MARGIN_X, MARGIN_TOP, { align: 'right' });

  let y = MARGIN_TOP + 8;
  doc.setFontSize(FONT_SIZE_BODY);
  doc.setTextColor(40, 40, 40);
  doc.setFont('helvetica', 'bold');
  doc.text(`${toStr(historia.codigo)} · ${toStr(historia.paciente)}`, MARGIN_X, y);
  y += LINE_HEIGHT;

  doc.setFont('helvetica', 'normal');
  const edadStr = toStr(historia.edad).trim() || '-';
  const distritoStr = toStr(historia.distrito).trim() || '-';
  doc.text(
    `${toStr(historia.tipoDocumento) || 'DNI'}: ${toStr(historia.dni)}   ·   Edad: ${edadStr} años   ·   Distrito: ${distritoStr}`,
    MARGIN_X,
    y
  );
  y += LINE_HEIGHT;
  if (soloEv) {
    doc.setFont('helvetica', 'italic');
    doc.text(`Reporte por evolución: ${toStr(soloEv)}`, MARGIN_X, y);
    y += LINE_HEIGHT;
  } else {
    doc.setFont('helvetica', 'italic');
    doc.text(`Total de evoluciones registradas: ${totalEv}`, MARGIN_X, y);
    y += LINE_HEIGHT;
  }
  doc.setFont('helvetica', 'normal');
  return y + 2;
}

export function generarPdfHistoriaClinica(opciones: GenerarPdfOpciones): jsPDF {
  const { historia, evoluciones, soloEvolucionId } = opciones;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const evolucionFiltro = soloEvolucionId ? normalizarCodigoEvolucion(toStr(soloEvolucionId)) : null;
  const evolucionesFiltradas = evolucionFiltro
    ? evoluciones.filter(
        (e) =>
          normalizarCodigoEvolucion(toStr(e.id_evolucion)) === evolucionFiltro ||
          normalizarCodigoEvolucion(toStr(e.id)) === evolucionFiltro
      )
    : evoluciones;

  let y = buildEncabezado(doc, historia, evoluciones.length, evolucionFiltro);

  // Sección Admisión
  y = writeSectionTitle(doc, 'Admisión', y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONT_SIZE_BODY);
  y = writeKeyValue(doc, 'Paciente', historia.paciente, y);
  y = writeKeyValue(doc, 'Documento', `${historia.tipoDocumento ?? 'DNI'} ${historia.dni}`, y);
  y = writeKeyValue(doc, 'Fecha de ingreso', historia.fechaIngreso, y);
  y = writeKeyValue(doc, 'Género', historia.genero ?? '', y);
  y = writeKeyValue(doc, 'Teléfono', historia.telefono ?? '', y);
  y = writeKeyValue(doc, 'E-mail', historia.email ?? '', y);
  y = writeKeyValue(doc, 'Dirección', historia.distrito ?? '', y);

  // Sección Triaje (los datos viven combinados en motivo / antecedentes).
  // Si por datos antiguos el texto trae varias versiones acumuladas con
  // separador "\n\n---\n", `escribirLineasClaveValor` se queda solo con la
  // última y elimina líneas duplicadas para evitar repetir información.
  y = writeSectionTitle(doc, 'Seguimiento - Triaje', y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONT_SIZE_BODY);
  y = writeKeyValue(doc, 'Estado de la HC', historia.estado, y);
  y = escribirLineasClaveValor(doc, historia.motivo ?? '', y);
  y = escribirLineasClaveValor(doc, historia.antecedentes ?? '', y);

  // Sección Datos Clínicos: solo los 4 campos que se escriben en el formulario
  // del médico inicial (Diagnóstico, Médico, Fecha 1ra consulta, Resumen).
  y = writeSectionTitle(doc, 'Datos Clínicos (médico inicial)', y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONT_SIZE_BODY);
  y = writeKeyValue(doc, 'Diagnóstico primario', historia.diagnostico, y);
  y = writeKeyValue(doc, 'Médico de la atención', historia.terapeuta, y);
  y = writeKeyValue(doc, 'Fecha de primera consulta', historia.fechaPrimeraConsulta ?? '', y);
  y = writeKeyValue(doc, 'Resumen clínico', historia.resumenClinico ?? '', y);

  // Sección Evoluciones / Seguimientos
  y = writeSectionTitle(doc, 'Seguimiento Clínico (Evoluciones)', y);

  if (evolucionesFiltradas.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(FONT_SIZE_BODY);
    y = ensureSpace(doc, y);
    doc.text('No hay evoluciones registradas en BD para este paciente.', MARGIN_X, y);
    y += LINE_HEIGHT;
  } else {
    evolucionesFiltradas.forEach((ev, idx) => {
      const codigo =
        normalizarCodigoEvolucion(toStr(ev.id_evolucion)) ??
        normalizarCodigoEvolucion(toStr(ev.id)) ??
        `Evaluación ${idx + 1}`;

      y = ensureSpace(doc, y, LINE_HEIGHT * 4);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(FONT_SIZE_BODY + 1);
      doc.setTextColor(20, 83, 45);
      const fechaTxt = fechaLegible(ev.fecha_hora);
      doc.text(`${codigo}${fechaTxt ? `  ·  ${fechaTxt}` : ''}`, MARGIN_X, y);
      doc.setTextColor(40, 40, 40);
      y += LINE_HEIGHT;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(FONT_SIZE_BODY);
      y = writeKeyValue(doc, 'Médico', toStr(ev.medico_id) || toStr(ev.medico), y);
      y = writeKeyValue(doc, 'Área', toStr(ev.area_procedencia) || toStr(ev.areaProcedencia), y);
      y = writeKeyValue(doc, 'Tipo de atención', toStr(ev.tipo_atencion) || toStr(ev.tipoAtencion), y);
      y = writeKeyValue(doc, 'Síntomas', toStr(ev.sintomas) || toStr(ev.subjetivo), y);
      y = writeKeyValue(doc, 'Hallazgos', toStr(ev.hallazgos) || toStr(ev.objetivo), y);
      y = writeKeyValue(doc, 'Diagnóstico', toStr(ev.diagnostico) || toStr(ev.evaluacion), y);
      y = writeKeyValue(doc, 'Tratamiento', toStr(ev.tratamiento) || toStr(ev.plan), y);
      y = writeKeyValue(doc, 'Observaciones', toStr(ev.observaciones), y);

      y = ensureSpace(doc, y);
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.2);
      doc.line(MARGIN_X, y, PAGE_WIDTH_A4 - MARGIN_X, y);
      y += LINE_HEIGHT;
    });
  }

  // Pie de página
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(FONT_SIZE_SMALL);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `Página ${i} de ${pageCount}  ·  ${historia.codigo}`,
      PAGE_WIDTH_A4 / 2,
      PAGE_HEIGHT_A4 - 8,
      { align: 'center' }
    );
  }

  return doc;
}

function nombreArchivoPdf(historia: HistoriaClinica, evolucionId?: string | null) {
  const base = `${historia.codigo || 'historia-clinica'}_${historia.dni || 'sin-dni'}`;
  const safeBase = base.replace(/[^a-zA-Z0-9_-]+/g, '_');
  if (evolucionId) {
    const evNorm = normalizarCodigoEvolucion(evolucionId) ?? evolucionId;
    return `${safeBase}_${evNorm}.pdf`;
  }
  return `${safeBase}_completo.pdf`;
}

export type ResultadoExportarPdf = {
  filename: string;
  base64: string;
  uploadStatus: 'ok' | 'pendiente' | 'error';
  uploadMensaje?: string;
};

/**
 * Genera el PDF, lo descarga al navegador e intenta subirlo al backend.
 * El upload usa POST /api/evolucion-clinica/pdf con JSON { contenido_base64, ... }.
 */
export async function exportarPdfHistoriaClinica(
  opciones: GenerarPdfOpciones
): Promise<ResultadoExportarPdf> {
  const { historia, soloEvolucionId } = opciones;
  const doc = generarPdfHistoriaClinica(opciones);
  const filename = nombreArchivoPdf(historia, soloEvolucionId ?? null);

  doc.save(filename);

  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;

  const idEvNorm = soloEvolucionId ? normalizarCodigoEvolucion(soloEvolucionId) : null;
  const payload = {
    codigo_historia: historia.codigo,
    dni_paciente: historia.dni,
    paciente: historia.paciente,
    id_evolucion: idEvNorm ?? null,
    tipo: idEvNorm ? 'evolucion' : 'historia_clinica_completa',
    filename,
    contenido_base64: base64,
    generado_en: new Date().toISOString(),
  };

  try {
    const res = await fetch('/api/evolucion-clinica/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return { filename, base64, uploadStatus: 'ok' };
    }
    if (res.status === 404 || res.status === 501) {
      return {
        filename,
        base64,
        uploadStatus: 'pendiente',
        uploadMensaje:
          'El backend aún no expone POST /evolucion-clinica/pdf. El PDF se descargó correctamente.',
      };
    }
    const errBody = await res.json().catch(() => ({}));
    const msg =
      typeof errBody?.message === 'string' ? errBody.message : `Código ${res.status}`;
    return {
      filename,
      base64,
      uploadStatus: 'error',
      uploadMensaje: `No se pudo guardar el PDF en BD: ${msg}`,
    };
  } catch (err) {
    return {
      filename,
      base64,
      uploadStatus: 'error',
      uploadMensaje:
        err instanceof Error
          ? `No se pudo guardar el PDF en BD: ${err.message}`
          : 'No se pudo guardar el PDF en BD.',
    };
  }
}
