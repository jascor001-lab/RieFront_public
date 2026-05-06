import { redirect } from 'next/navigation';

/** Ruta legada `/citas` → panel principal de citas. */
export default function CitasLegacyIndexPage() {
  redirect('/dashboard/citas');
}
