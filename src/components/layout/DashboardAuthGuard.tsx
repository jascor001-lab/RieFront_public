'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { tieneSesionActivaCliente } from '@/lib/devSession';
import { useAuthStore } from '@/store/useAuthStore';

function SpinnerPantalla() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F7F4]">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-green-600 border-t-transparent" />
    </div>
  );
}

export function DashboardAuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [listo, setListo] = useState(false);
  const [autorizado, setAutorizado] = useState(false);

  useEffect(() => {
    const { hydrateDesignSession } = useAuthStore.getState();
    const token = localStorage.getItem('token')?.trim();

    if (token) {
      useAuthStore.setState({
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } else {
      hydrateDesignSession();
    }

    const ok =
      useAuthStore.getState().isAuthenticated || tieneSesionActivaCliente();
    setAutorizado(ok);
    setListo(true);

    if (!ok) {
      router.replace('/login');
    }
  }, [router]);

  useEffect(() => {
    if (!listo) return;
    const ok = isAuthenticated || tieneSesionActivaCliente();
    setAutorizado(ok);
    if (!ok) {
      router.replace('/login');
    }
  }, [isAuthenticated, listo, router]);

  if (!listo) {
    return <SpinnerPantalla />;
  }

  if (!autorizado) {
    return <SpinnerPantalla />;
  }

  return <>{children}</>;
}
