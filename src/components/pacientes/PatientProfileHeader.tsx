// components/pacientes/PatientProfileHeader.tsx
import Image from 'next/image';
import samplechild from '@/seed/profiles/samplechild.png';

export const PatientProfileHeader = () => {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        
        {/* Contenedor de imagen */}
        <div className="relative w-16 h-16 rounded-full overflow-hidden bg-gray-200">
          <Image
            src={samplechild}
            alt="Foto del paciente"
            fill
            className="object-cover"
          />
        </div>

        <div>
          <h2 className="text-xl font-semibold">Luciana Diaz García</h2>
          <p className="text-sm text-gray-500">
            8 años • 12/04/2018 • DNI: 65325466
          </p>
        </div>

        <span className="ml-3 text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
          Historia activa
        </span>
      </div>

      <button className="px-4 py-2 bg-green-600 text-white rounded-xl text-sm">
        Descargar historia
      </button>
    </div>
  );
};