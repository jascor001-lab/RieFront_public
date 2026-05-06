import { redirect } from 'next/navigation';

type Props = { params: { id: string } };

/** Ruta legada → misma vista bajo `/dashboard`. */
export default function PacienteHistoriaClinicaLegacyPage({ params }: Props) {
  const id = params?.id ?? '';
  redirect(id ? `/dashboard/pacientes/${id}/historia-clinica` : '/dashboard/pacientes');
}
