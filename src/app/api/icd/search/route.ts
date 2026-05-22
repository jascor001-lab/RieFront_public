import { NextResponse } from 'next/server';
import { getBackendIcdSearchUrl } from '@/lib/backendOrigin';
import { buscarIcdBackend } from '@/lib/icdSearchBackend';
import { buscarIcdNih } from '@/lib/icdNihSearch';

const NIH_FALLBACK_DISABLED = process.env.ICD_NIH_FALLBACK === '0';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim() ?? '';
  const page = Math.max(1, Number(searchParams.get('page')?.trim() || '1') || 1);

  if (!q) {
    return NextResponse.json({ message: 'Parámetro q requerido' }, { status: 400 });
  }

  let backendError: string | undefined;

  try {
    const body = await buscarIcdBackend(q, page);
    return NextResponse.json(body);
  } catch (err) {
    backendError = err instanceof Error ? err.message : String(err);
  }

  if (NIH_FALLBACK_DISABLED) {
    return NextResponse.json(
      {
        message: 'No se pudo conectar con el servicio de enfermedades (CIE)',
        ...(process.env.NODE_ENV === 'development' && {
          detail: backendError,
          target: getBackendIcdSearchUrl(),
        }),
      },
      { status: 502 }
    );
  }

  try {
    const nih = await buscarIcdNih(q, page);
    return NextResponse.json(nih);
  } catch (err) {
    const nihError = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      {
        message: 'No se pudo conectar con el servicio de enfermedades (CIE)',
        ...(process.env.NODE_ENV === 'development' && {
          detail: `${backendError ?? 'backend'}; NIH: ${nihError}`,
          target: getBackendIcdSearchUrl(),
        }),
      },
      { status: 502 }
    );
  }
}
