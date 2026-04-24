// components/historia-clinica/GeneralDataForm.tsx
import { Input } from '../ui/input/Input';

export const GeneralDataForm = () => {
  return (
    <div className="grid grid-cols-2 gap-4">
      <Input label="Nombres" />
      <Input label="Apellidos" />
      <Input label="DNI" />
      <Input label="Teléfono" />
    </div>
  );
};