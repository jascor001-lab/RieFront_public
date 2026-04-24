import { ReactNode } from 'react';

type Props = {
  label: string;
  value: ReactNode;
};

export const PatientInfoCard = ({ label, value }: Props) => {
  return (
    <div className="bg-white border rounded-xl p-4 flex flex-col">
      <span className="text-xs text-gray-400">{label}</span>
      <span className="text-sm font-medium text-gray-700">
        {value}
      </span>
    </div>
  );
};