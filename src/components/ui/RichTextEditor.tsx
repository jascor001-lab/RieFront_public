'use client';

import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { richTextToPlain, sanitizeRichTextHtml } from '@/lib/richText';

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minHeight?: string;
  editorClassName?: string;
  id?: string;
};

function ToolbarButton({
  title,
  onClick,
  children,
  disabled,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="flex h-8 min-w-[2rem] items-center justify-center rounded-lg px-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-white hover:text-green-800 disabled:opacity-40 disabled:pointer-events-none"
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Escriba aquí…',
  disabled = false,
  minHeight = '72px',
  editorClassName = '',
  id,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const syncing = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || syncing.current) return;
    const safe = sanitizeRichTextHtml(value);
    if (el.innerHTML !== safe) {
      el.innerHTML = safe;
    }
  }, [value]);

  const emitChange = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    syncing.current = true;
    const html = sanitizeRichTextHtml(el.innerHTML);
    if (el.innerHTML !== html) el.innerHTML = html;
    onChange(html);
    requestAnimationFrame(() => {
      syncing.current = false;
    });
  }, [onChange]);

  const exec = (command: string, val?: string) => {
    if (disabled) return;
    ref.current?.focus();
    document.execCommand(command, false, val);
    emitChange();
  };

  return (
    <div
      className={`rich-text-editor rounded-xl border border-gray-200 bg-gray-50/50 overflow-hidden focus-within:border-green-500 focus-within:ring-2 focus-within:ring-green-500/20 ${
        disabled ? 'opacity-70' : ''
      }`}
    >
      <div
        className="flex flex-wrap items-center gap-0.5 border-b border-gray-200/80 bg-gray-100/60 px-2 py-1.5"
        role="toolbar"
        aria-label="Formato de texto"
      >
        <ToolbarButton title="Negrita" disabled={disabled} onClick={() => exec('bold')}>
          <strong>B</strong>
        </ToolbarButton>
        <ToolbarButton title="Cursiva" disabled={disabled} onClick={() => exec('italic')}>
          <em>I</em>
        </ToolbarButton>
        <ToolbarButton title="Subrayado" disabled={disabled} onClick={() => exec('underline')}>
          <span className="underline">U</span>
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-gray-300" aria-hidden />
        <ToolbarButton
          title="Lista con viñetas"
          disabled={disabled}
          onClick={() => exec('insertUnorderedList')}
        >
          •
        </ToolbarButton>
        <ToolbarButton
          title="Lista numerada"
          disabled={disabled}
          onClick={() => exec('insertOrderedList')}
        >
          1.
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-gray-300" aria-hidden />
        <ToolbarButton title="Quitar formato" disabled={disabled} onClick={() => exec('removeFormat')}>
          ✕
        </ToolbarButton>
      </div>
      <div
        id={id}
        ref={ref}
        role="textbox"
        aria-multiline
        contentEditable={!disabled}
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitChange}
        onBlur={emitChange}
        style={{ minHeight }}
        className={`rich-text-editor__area w-full px-3 py-2.5 text-sm text-gray-800 outline-none ${
          disabled ? 'cursor-not-allowed bg-gray-100 text-gray-500' : 'bg-white/80'
        } ${editorClassName}`}
      />
    </div>
  );
}

/** Vista de solo lectura para HTML sanitizado. */
export function RichTextContent({
  html,
  className = '',
  emptyLabel = '—',
}: {
  html: string;
  className?: string;
  emptyLabel?: string;
}) {
  const safe = sanitizeRichTextHtml(html);
  if (!richTextToPlain(safe)) {
    return <span className="text-gray-400">{emptyLabel}</span>;
  }
  return (
    <div
      className={`rich-text-content text-sm text-gray-700 leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}
