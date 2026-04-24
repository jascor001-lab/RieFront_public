// components/ui/input/Input.tsx
export const Input = ({ label, ...props }: any) => {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-xs text-gray-500">{label}</label>}
      <input
        className="border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
        {...props}
      />
    </div>
  );
};