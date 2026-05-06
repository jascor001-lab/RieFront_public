import Link from 'next/link';

type Props = {
  params: { id: string };
};

/**
 * Ruta legada `/citas/[id]`. El flujo principal vive en `/dashboard/citas`.
 */
export default function CitaDetalleLegacyPage({ params }: Props) {
  const id = params?.id ?? '';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-8 text-center">
      <h1 className="text-xl font-semibold text-slate-800">Cita {id ? `#${id}` : ''}</h1>
      <p className="max-w-md text-slate-600">
        Esta URL ya no se usa. Gestiona las citas desde el panel del consultorio.
      </p>
      <Link
        href="/dashboard/citas"
        className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-green-700"
      >
        Ir a Citas
      </Link>
    </div>
  );
}
