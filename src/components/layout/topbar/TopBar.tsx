// components/layout/topbar/TopBar.tsx
export const TopBar = () => {
  return (
    <div className="h-16 bg-white border-b flex items-center justify-between px-6">
      <h2 className="font-semibold text-gray-700">Historia Clínica</h2>

      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-500">María Fernanda</span>
        <div className="w-8 h-8 bg-green-200 rounded-full" />
      </div>
    </div>
  );
};