/** Utilidades para campos clínicos con formato (HTML ligero). */

const ALLOWED_TAGS = new Set([
  'B',
  'I',
  'U',
  'STRONG',
  'EM',
  'UL',
  'OL',
  'LI',
  'P',
  'BR',
  'DIV',
  'SPAN',
]);

/** Convierte HTML a texto plano (PDF, tablas, validación). */
export function richTextToPlain(html: string): string {
  const raw = String(html ?? '').trim();
  if (!raw) return '';
  if (!/<[a-z][\s\S]*>/i.test(raw)) return raw;

  if (typeof document !== 'undefined') {
    const div = document.createElement('div');
    div.innerHTML = raw
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<\/li>/gi, '\n');
    const text = (div.textContent || div.innerText || '').replace(/\n{3,}/g, '\n\n');
    return text.trim();
  }

  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .trim();
}

export function isRichTextEmpty(html: string | undefined): boolean {
  return !richTextToPlain(String(html ?? '')).trim();
}

function sanitizeNode(node: Node): void {
  const children = [...node.childNodes];
  for (const child of children) {
    if (child.nodeType === Node.TEXT_NODE) continue;
    if (child.nodeType !== Node.ELEMENT_NODE) {
      child.parentNode?.removeChild(child);
      continue;
    }
    const el = child as HTMLElement;
    if (!ALLOWED_TAGS.has(el.tagName)) {
      const parent = el.parentNode;
      if (!parent) continue;
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      parent.removeChild(el);
      continue;
    }
    const attrs = [...el.attributes];
    for (const attr of attrs) {
      el.removeAttribute(attr.name);
    }
    sanitizeNode(el);
  }
}

/** Limpia HTML pegado o generado por el editor (solo formato básico). */
export function sanitizeRichTextHtml(html: string): string {
  const raw = String(html ?? '').trim();
  if (!raw) return '';
  if (typeof document === 'undefined') return raw;

  const doc = new DOMParser().parseFromString(raw, 'text/html');
  sanitizeNode(doc.body);
  const out = doc.body.innerHTML.trim();
  if (out === '<br>' || out === '<div><br></div>') return '';
  return out;
}
