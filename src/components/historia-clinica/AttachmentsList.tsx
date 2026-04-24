// components/historia-clinica/AttachmentsList.tsx

export const AttachmentsList = () => {
  const files = [
    { name: 'Informe inicial.pdf', size: '1.2 MB' },
    { name: 'Evaluación.docx', size: '856 KB' },
  ];

  return (
    <div className="bg-white border rounded-xl p-4">
      <h3 className="text-sm font-semibold mb-3">
        Archivos adjuntos recientes
      </h3>

      <div className="space-y-2">
        {files.map((file, i) => (
          <div
            key={i}
            className="flex justify-between text-sm border p-2 rounded"
          >
            <span>{file.name}</span>
            <span className="text-gray-400">{file.size}</span>
          </div>
        ))}
      </div>
    </div>
  );
};