// components/historia-clinica/GeneralDataForm.tsx
import { Input } from '../ui/input/Input';

type GeneralDataFormProps = {
  tipoDocumento?: string;
};

export const GeneralDataForm = ({ tipoDocumento = 'DNI' }: GeneralDataFormProps) => {
  const documentoLabel = `${(tipoDocumento || 'DNI').toUpperCase()} / Documento`;
  return (
    <div className="grid grid-cols-2 gap-4">
      <Input label="Nombres" />
      <Input label="Apellidos" />
      <Input label={documentoLabel} />
      <Input label="Teléfono" />
    </div>
  );
};
