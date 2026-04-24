// components/shared/StatusBadge.tsx

type Status = 'activo' | 'pendiente' | 'alerta';

type Props = {
  status: Status;
};

export const StatusBadge = ({ status }: Props) => {
  const map: Record<Status, string> = {
    activo: 'bg-green-100 text-green-700',
    pendiente: 'bg-yellow-100 text-yellow-700',
    alerta: 'bg-red-100 text-red-700',
  };

  return (
    <span className={`px-2 py-1 rounded text-xs ${map[status]}`}>
      {status}
    </span>
  );
};