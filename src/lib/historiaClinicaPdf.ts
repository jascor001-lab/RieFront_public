/**
 * Generación de PDF de Historia Clínica + Evoluciones.
 * Usa jspdf en cliente y opcionalmente sube el archivo en base64 a la BD.
 */
import { jsPDF } from 'jspdf';
import type { HistoriaClinica } from '@/store/useHistoriasStore';
import type { EvolucionApiItem } from '@/lib/evolucionBd';
import { normalizarCodigoEvolucion } from '@/lib/evolucionBd';
import { etiquetaResultadoEnLista, textoResultadoParaPdf, type ResultadoItem } from '@/lib/resultadoBd';
import {
  MODULOS_EXPEDIENTE,
  SECCIONES_EXPEDIENTE,
  textoModuloExpediente,
  expedienteDesdeHistoria,
  textoSeccionExpediente,
  type SeccionExpedienteKey,
} from '@/lib/expedienteTerapeutico';

export type GenerarPdfOpciones = {
  historia: HistoriaClinica;
  evoluciones: EvolucionApiItem[];
  /** Si se pasa, solo se incluye esa evolución (descarga por diagnóstico). */
  soloEvolucionId?: string | null;
  /** Solo informes (11) y consentimientos (12). */
  soloDocumentacion?: boolean;
  /** Incluir informes y consentimientos en PDF completo. */
  incluirDocumentacion?: boolean;
  /** Resultados clínicos a anexar al PDF completo. */
  resultadosClinicos?: ResultadoItem[];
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

function writeBodyMultiline(doc: jsPDF, cuerpo: string, y: number): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONT_SIZE_BODY);
  for (const linea of cuerpo.split('\n')) {
    const t = linea.trim();
    if (!t) {
      y += LINE_HEIGHT * 0.5;
      continue;
    }
    y = ensureSpace(doc, y);
    const wrapped = doc.splitTextToSize(t, PAGE_WIDTH_A4 - MARGIN_X * 2) as string[];
    doc.text(wrapped, MARGIN_X, y);
    y += LINE_HEIGHT * wrapped.length;
  }
  return y;
}

function buildEncabezado(doc: jsPDF, historia: HistoriaClinica, totalEv: number, soloEv?: string | null): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(FONT_SIZE_TITLE);
  doc.setTextColor(20, 83, 45);
  doc.text('Expediente terapéutico · Resumen', MARGIN_X, MARGIN_TOP);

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

export function generarPdfResultadoClinico(
  historia: HistoriaClinica,
  resultado: ResultadoItem,
  index: number
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = buildEncabezado(doc, historia, 0, null);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(FONT_SIZE_SECTION);
  doc.text('Resultado clínico de la atención', MARGIN_X, y);
  y += LINE_HEIGHT * 1.5;
  y = writeSectionTitle(doc, etiquetaResultadoEnLista(resultado, index), y);
  y = writeBodyMultiline(doc, textoResultadoParaPdf(resultado), y);
  if (resultado.consultaId) {
    y = writeKeyValue(doc, 'Consulta ID', resultado.consultaId, y);
  }
  return doc;
}

export function generarPdfHistoriaClinica(opciones: GenerarPdfOpciones): jsPDF {
  const {
    historia,
    evoluciones,
    soloEvolucionId,
    soloDocumentacion,
    incluirDocumentacion = false,
    resultadosClinicos = [],
  } = opciones;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const exp = expedienteDesdeHistoria(historia);

  if (soloDocumentacion) {
    let y = buildEncabezado(doc, historia, 0, null);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(FONT_SIZE_SECTION);
    doc.text('Informes y consentimientos', MARGIN_X, y);
    y += LINE_HEIGHT * 1.5;

    for (const key of ['informes', 'consentimientos'] as const) {
      const meta = SECCIONES_EXPEDIENTE.find((s) => s.key === key);
      const cuerpo = textoSeccionExpediente(key, exp, historia, []).trim();
      if (!cuerpo) continue;
      y = writeSectionTitle(doc, meta ? `${meta.num}. ${meta.label}` : key, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(FONT_SIZE_BODY);
      for (const linea of cuerpo.split('\n')) {
        const t = linea.trim();
        if (!t) {
          y += LINE_HEIGHT * 0.5;
          continue;
        }
        y = ensureSpace(doc, y);
        const wrapped = doc.splitTextToSize(t, PAGE_WIDTH_A4 - MARGIN_X * 2) as string[];
        doc.text(wrapped, MARGIN_X, y);
        y += LINE_HEIGHT * wrapped.length;
      }
      y += 2;
    }
    return doc;
  }

  const evolucionFiltro = soloEvolucionId ? normalizarCodigoEvolucion(toStr(soloEvolucionId)) : null;
  const evolucionesFiltradas = evolucionFiltro
    ? evoluciones.filter(
        (e) =>
          normalizarCodigoEvolucion(toStr(e.id_evolucion)) === evolucionFiltro ||
          normalizarCodigoEvolucion(toStr(e.id)) === evolucionFiltro
      )
    : evoluciones;

  let y = buildEncabezado(doc, historia, evoluciones.length, evolucionFiltro);

  if (soloEvolucionId) {
    const cuerpo = textoSeccionExpediente('evolucion', exp, historia, evolucionesFiltradas).trim();
    if (cuerpo) {
      y = writeSectionTitle(doc, '5. Seguimiento evolutivo', y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(FONT_SIZE_BODY);
      for (const linea of cuerpo.split('\n')) {
        const t = linea.trim();
        if (!t) {
          y += LINE_HEIGHT * 0.5;
          continue;
        }
        y = ensureSpace(doc, y);
        const wrapped = doc.splitTextToSize(t, PAGE_WIDTH_A4 - MARGIN_X * 2) as string[];
        doc.text(wrapped, MARGIN_X, y);
        y += LINE_HEIGHT * wrapped.length;
      }
    }
    return doc;
  }

  for (const mod of MODULOS_EXPEDIENTE) {
    const cuerpo = textoModuloExpediente(
      mod.key,
      exp,
      historia,
      mod.key === 'seguimientoEvolutivo' ? evolucionesFiltradas : evoluciones
    ).trim();
    if (!cuerpo && mod.key !== 'seguimientoEvolutivo') continue;

    y = writeSectionTitle(doc, `${mod.num}. ${mod.label}`, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(FONT_SIZE_BODY);
    const lineas = cuerpo.split('\n');
    for (const linea of lineas) {
      const t = linea.trim();
      if (!t) {
        y += LINE_HEIGHT * 0.5;
        continue;
      }
      y = ensureSpace(doc, y);
      const wrapped = doc.splitTextToSize(t, PAGE_WIDTH_A4 - MARGIN_X * 2) as string[];
      doc.text(wrapped, MARGIN_X, y);
      y += LINE_HEIGHT * wrapped.length;
    }
    y += 2;
  }

  if (incluirDocumentacion) {
    for (const key of ['informes', 'consentimientos'] as const) {
      const meta = SECCIONES_EXPEDIENTE.find((s) => s.key === key);
      const cuerpo = textoSeccionExpediente(key, exp, historia, []).trim();
      if (!cuerpo) continue;
      y = writeSectionTitle(doc, meta ? `${meta.num}. ${meta.label}` : key, y);
      y = writeBodyMultiline(doc, cuerpo, y);
      y += 2;
    }
  }

  if (resultadosClinicos.length > 0) {
    y = writeSectionTitle(doc, 'Resultados clínicos registrados', y);
    resultadosClinicos.forEach((r, i) => {
      y = writeSectionTitle(doc, etiquetaResultadoEnLista(r, i), y);
      y = writeBodyMultiline(doc, textoResultadoParaPdf(r), y);
      y += 2;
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
export async function exportarPdfConsentimientos(
  historia: HistoriaClinica
): Promise<ResultadoExportarPdf> {
  return exportarPdfHistoriaClinica({
    historia,
    evoluciones: [],
    soloDocumentacion: true,
  });
}

export function descargarPdfCliente(doc: jsPDF, filename: string): void {
  doc.save(filename.replace(/[^a-zA-Z0-9._-]+/g, '_'));
}

export function exportarPdfResultadoSeleccionado(
  historia: HistoriaClinica,
  resultado: ResultadoItem,
  index: number
): void {
  const doc = generarPdfResultadoClinico(historia, resultado, index);
  descargarPdfCliente(
    doc,
    `Resultado_${index + 1}_${historia.codigo || historia.dni || 'paciente'}.pdf`
  );
}

export async function exportarPdfExpedienteCompleto(
  historia: HistoriaClinica,
  resultadosClinicos: ResultadoItem[]
): Promise<ResultadoExportarPdf> {
  return exportarPdfHistoriaClinica({
    historia,
    evoluciones: [],
    incluirDocumentacion: true,
    resultadosClinicos,
  });
}

export async function exportarPdfHistoriaClinica(
  opciones: GenerarPdfOpciones
): Promise<ResultadoExportarPdf> {
  const { historia, soloEvolucionId, soloDocumentacion, incluirDocumentacion } = opciones;
  const doc = generarPdfHistoriaClinica(opciones);
  const filename = soloDocumentacion
    ? `Consentimientos_${historia.codigo || historia.dni}.pdf`
    : incluirDocumentacion
      ? `ExpedienteCompleto_${historia.codigo || historia.dni || 'paciente'}.pdf`
      : nombreArchivoPdf(historia, soloEvolucionId ?? null);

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
