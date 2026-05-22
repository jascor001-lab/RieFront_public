// components/pacientes/PatientProfileHeader.tsx
import Image, { type StaticImageData } from 'next/image';
import samplechild from '@/seed/profiles/samplechild.png';

type PatientProfileHeaderProps = {
  nombre?: string;
  edad?: number | string;
  fechaNacimiento?: string;
  tipoDocumento?: string;
  documento?: string;
  estadoHistoria?: string;
  fotoSrc?: StaticImageData | string;
  onDescargar?: () => void;
};

export const PatientProfileHeader = ({
  nombre = 'Paciente',
  edad,
  fechaNacimiento,
  tipoDocumento = 'DNI',
  documento = '-',
  estadoHistoria = 'Historia activa',
  fotoSrc = samplechild,
  onDescargar,
}: PatientProfileHeaderProps) => {
  const tipoUpper = (tipoDocumento || 'DNI').toUpperCase();
  const subtituloPartes = [
    edad ? `${edad} años` : '',
    fechaNacimiento || '',
    documento ? `${tipoUpper}: ${documento}` : '',
  ].filter(Boolean);

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="relative w-16 h-16 rounded-full overflow-hidden bg-gray-200">
          <Image
            src={fotoSrc}
            alt={`Foto de ${nombre}`}
            fill
            className="object-cover"
          />
        </div>

        <div>
          <h2 className="text-xl font-semibold">{nombre}</h2>
          <p className="text-sm text-gray-500">{subtituloPartes.join(' • ')}</p>
        </div>

        <span className="ml-3 text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
          {estadoHistoria}
        </span>
      </div>

      <button
        type="button"
        onClick={onDescargar}
        className="px-4 py-2 bg-green-600 text-white rounded-xl text-sm"
      >
        Descargar historia
      </button>
    </div>
  );
};
