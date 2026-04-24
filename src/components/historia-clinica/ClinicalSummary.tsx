// components/historia-clinica/ClinicalSummary.tsx
export const ClinicalSummary = () => {
  return (
    <div className="bg-green-50 border border-green-200 p-4 rounded-xl">
      <ul className="text-sm text-green-800 space-y-1">
        <li>✔ Diagnóstico: Trastorno del lenguaje</li>
        <li>✔ Frecuencia: 2 sesiones/semana</li>
        <li>✔ Próxima evaluación: 15/06/2026</li>
      </ul>
    </div>
  );
};