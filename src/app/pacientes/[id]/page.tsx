import { redirect } from 'next/navigation';

type Props = { params: { id: string } };

/** Ruta legada `/pacientes/[id]` → historia clínica en el panel. */
export default function PacienteLegacyDetailPage({ params }: Props) {
  const id = params?.id ?? '';
  redirect(id ? `/dashboard/pacientes/${id}/historia-clinica` : '/dashboard/pacientes');
}
