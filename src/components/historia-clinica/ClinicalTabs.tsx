// components/historia-clinica/ClinicalTabs.tsx
import { MODULOS_EXPEDIENTE } from '@/lib/expedienteTerapeutico';

export const ClinicalTabs = () => {
  const tabs = MODULOS_EXPEDIENTE.map((m) => m.label);

  return (
    <div className="flex gap-6 border-b text-sm">
      {tabs.map(tab => (
        <button
          key={tab}
          className="pb-3 border-b-2 border-transparent hover:border-green-600"
        >
          {tab}
        </button>
      ))}
    </div>
  );
};