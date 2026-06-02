'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { logger } from '@/lib/logger';

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  useEffect(() => {
    if (token) {
      // Guardar el token en localStorage para que axiosClient lo use en las peticiones al backend (puerto 3006)
      localStorage.setItem('token', token);

      try {
        // Decodificar el payload del JWT
        const payloadBase64 = token.split('.')[1];
        // Reemplazar caracteres especiales de Base64Url
        const base64 = payloadBase64.replace(/-/g, '+').replace(/_/g, '/');
        const decodedPayload = JSON.parse(decodeURIComponent(atob(base64).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join('')));
        
        // Guardar la sesión en zustand
        useAuthStore.setState({
          user: {
            name: decodedPayload.name || decodedPayload.nombres || 'Usuario',
            lastname: decodedPayload.lastname || decodedPayload.apellidos || 'SSO',
            age: decodedPayload.age || 0,
            area: decodedPayload.area || decodedPayload.rol || 'General',
          },
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });

        // Redirigir a la vista tablero del front
        router.push('/dashboard');
      } catch {
        logger.error('Token SSO inválido');
        localStorage.removeItem('token');
        useAuthStore.setState({ error: 'Token inválido', isLoading: false });
        router.push('/login');
      }
    } else {
      router.push('/login');
    }
  }, [token, router]);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#004225]">
      <div className="flex flex-col items-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-white border-t-transparent mb-4"></div>
        <p className="text-white text-lg font-medium tracking-wide">Sincronización exitosa. Redirigiendo...</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen w-full items-center justify-center bg-[#004225]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-white border-t-transparent"></div>
      </div>
    }>
      <CallbackHandler />
    </Suspense>
  );
}
