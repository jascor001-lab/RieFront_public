// components/dashboard/AppointmentsTable.tsx
export const AppointmentsTable = () => {
  return (
    <div className="bg-white rounded-xl border overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-gray-500">
          <tr>
            <th className="p-3 text-left">Hora</th>
            <th>Paciente</th>
            <th>Área clínica</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t">
            <td className="p-3">08:00</td>
            <td>Luciana Pérez</td>
            <td>Lenguaje</td>
            <td>
              <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs">
                Confirmada
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};