// components/shared/QuickNotes.tsx

export const QuickNotes = () => {
  return (
    <div className="bg-white border rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-semibold">Notas rápidas</h3>

      <textarea
        placeholder="Escribe una nota..."
        className="w-full border rounded-lg p-2 text-sm"
      />

      <button className="bg-green-600 text-white px-3 py-2 rounded-lg text-sm">
        Guardar nota
      </button>
    </div>
  );
};