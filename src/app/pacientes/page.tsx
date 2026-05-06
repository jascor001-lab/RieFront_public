import { redirect } from 'next/navigation';

/** Ruta legada `/pacientes` → panel principal. */
export default function PacientesLegacyIndexPage() {
  redirect('/dashboard/pacientes');
}
