// components/pacientes/PatientHeader.tsx
export const PatientHeader = () => {
  return (
    <div className="flex items-center gap-4">
      <div className="w-16 h-16 bg-gray-200 rounded-full" />

      <div>
        <h2 className="text-lg font-semibold">Luciana Pérez</h2>
        <p className="text-sm text-gray-500">8 años • DNI 65325466</p>
      </div>
    </div>
  );
};