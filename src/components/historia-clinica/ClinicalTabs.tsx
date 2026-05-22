// components/historia-clinica/ClinicalTabs.tsx
export const ClinicalTabs = () => {
  const tabs = [
    'Datos',
    'Motivo',
    'Antecedentes',
    'Evaluación',
    'Diagnóstico',
    'Plan',
    'Observación',
  ];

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