// components/historia-clinica/InternalNotes.tsx
'use client';

import { TextareaHTMLAttributes } from 'react';

type Props = {
  value?: string;
  onChange?: (value: string) => void;
};

export const InternalNotes = ({ value = '', onChange }: Props) => {
  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 space-y-3">
      
      {/* Header */}
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-semibold text-gray-700">
          Notas internas
        </h3>

        <span className="text-xs text-gray-400">
          Última actualización
        </span>
      </div>

      {/* Textarea */}
      <textarea
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder="Escribe observaciones clínicas..."
        className="
          w-full min-h-[100px]
          bg-white border rounded-xl p-3 text-sm
          focus:outline-none focus:ring-2 focus:ring-yellow-400
        "
      />

      {/* Footer */}
      <div className="flex justify-between items-center">
        <span className="text-xs text-gray-400">
          Guardado automático
        </span>

        <button className="text-xs text-green-600 hover:underline">
          Editar
        </button>
      </div>
    </div>
  );
};