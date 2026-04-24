// components/shared/QuickActions.tsx
import { ButtonHTMLAttributes } from 'react';

type Action = {
  label: string;
  variant?: 'primary' | 'secondary';
  onClick?: () => void;
};

type Props = {
  actions?: Action[];
};

export const QuickActions = ({ actions }: Props) => {
  const defaultActions: Action[] = [
    { label: 'Nueva consulta', variant: 'primary' },
    { label: 'Subir archivo', variant: 'secondary' },
    { label: 'Imprimir resumen', variant: 'secondary' },
  ];

  const list = actions ?? defaultActions;

  return (
    <div className="bg-white border rounded-2xl p-4 space-y-4">
      <h3 className="text-sm font-semibold text-gray-700">
        Acciones rápidas
      </h3>

      <div className="flex flex-wrap gap-2">
        {list.map((action, i) => (
          <button
            key={i}
            onClick={action.onClick}
            className={`
              px-3 py-2 rounded-xl text-sm transition
              ${
                action.variant === 'primary'
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }
            `}
          >
            {action.label}
          </button>
        ))}
      </div>
    </div>
  );
};