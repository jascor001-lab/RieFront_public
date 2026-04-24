// components/citas/UpcomingAppointments.tsx

export const UpcomingAppointments = () => {
  const data = [
    { date: '15 MAY', title: 'Lenguaje', status: 'Confirmada' },
    { date: '17 MAY', title: 'Psicología', status: 'Confirmada' },
    { date: '22 MAY', title: 'Ocupacional', status: 'Pendiente' },
  ];

  return (
    <div className="bg-white border rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-semibold">Próximas citas</h3>

      {data.map((item, i) => (
        <div key={i} className="flex justify-between text-sm">
          <span>{item.date}</span>
          <span>{item.title}</span>
          <span className="text-green-600">{item.status}</span>
        </div>
      ))}
    </div>
  );
};