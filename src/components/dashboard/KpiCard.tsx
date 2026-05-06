// components/dashboard/KpiCard.tsx
type KpiCardProps = { title: string; value: string | number };

export const KpiCard = ({ title, value }: KpiCardProps) => {
  return (
    <div className="bg-white p-4 rounded-xl border shadow-sm">
      <p className="text-sm text-gray-500">{title}</p>
      <h3 className="text-2xl font-bold text-green-700">{value}</h3>
    </div>
  );
};