// components/layout/sidebar/Sidebar.tsx
export const Sidebar = () => {
  const items = [
    'Dashboard',
    'Citas',
    'Pacientes',
    'Historias Clínicas',
    'Reportes',
  ];

  return (
    <aside className="w-64 bg-[#14532D] text-white h-screen p-4 flex flex-col">
      <h1 className="text-xl font-bold mb-6">MoliRie</h1>

      <nav className="space-y-2">
        {items.map((item, i) => (
          <div
            key={i}
            className="px-3 py-2 rounded-lg hover:bg-green-700 cursor-pointer"
          >
            {item}
          </div>
        ))}
      </nav>
    </aside>
  );
};