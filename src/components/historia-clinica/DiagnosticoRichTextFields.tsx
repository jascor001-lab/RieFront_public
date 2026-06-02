'use client';

import type { ReactNode } from 'react';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import type { ExpedienteTerapeutico } from '@/lib/expedienteTerapeutico';

type Props = {
  value: ExpedienteTerapeutico['diagnostico'];
  onChange: (patch: Partial<ExpedienteTerapeutico['diagnostico']>) => void;
  disabled?: boolean;
};

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  );
}

/** Diagnóstico principal y asociados con texto enriquecido. */
export function DiagnosticoRichTextFields({ value, onChange, disabled = false }: Props) {
  return (
    <div className="space-y-4">
      <Field label="Diagnóstico principal (texto libre)">
        <RichTextEditor
          value={value.principal}
          onChange={(principal) => onChange({ principal })}
          disabled={disabled}
          minHeight="88px"
          placeholder="Describa el diagnóstico principal en sus palabras…"
        />
      </Field>
      <Field label="Diagnósticos asociados">
        <RichTextEditor
          value={value.asociados}
          onChange={(asociados) => onChange({ asociados })}
          disabled={disabled}
          minHeight="72px"
          placeholder="Otros diagnósticos o comorbilidades (texto libre)…"
        />
      </Field>
    </div>
  );
}
