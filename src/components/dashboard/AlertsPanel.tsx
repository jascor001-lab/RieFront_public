// components/dashboard/AlertsPanel.tsx

export const AlertsPanel = () => {
  const items = [
    { text: '5 informes pendientes', color: 'bg-red-100 text-red-600' },
    { text: '3 seguimientos', color: 'bg-yellow-100 text-yellow-600' },
    { text: '2 citas por confirmar', color: 'bg-blue-100 text-blue-600' },
  ];

  return (
    <div className="bg-white border rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-semibold">Alertas y pendientes</h3>

      {items.map((item, i) => (
        <div
          key={i}
          className={`p-3 rounded-lg text-sm ${item.color}`}
        >
          {item.text}
        </div>
      ))}
    </div>
  );
};