// components/pacientes/PatientHeader.tsx
type PatientHeaderProps = {
  nombre?: string;
  edad?: number | string;
  tipoDocumento?: string;
  documento?: string;
};

export const PatientHeader = ({
  nombre = 'Paciente',
  edad,
  tipoDocumento = 'DNI',
  documento,
}: PatientHeaderProps) => {
  const tipoUpper = (tipoDocumento || 'DNI').toUpperCase();
  const subtitulo = [edad ? `${edad} años` : '', documento ? `${tipoUpper} ${documento}` : '']
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="flex items-center gap-4">
      <div className="w-16 h-16 bg-gray-200 rounded-full" />

      <div>
        <h2 className="text-lg font-semibold">{nombre}</h2>
        <p className="text-sm text-gray-500">{subtitulo}</p>
      </div>
    </div>
  );
};
