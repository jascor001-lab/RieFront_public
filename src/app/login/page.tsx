'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';

export default function LoginPage() {
  const router = useRouter();
  const { enterSession, isLoading } = useAuthStore();

  const handleIniciarSesion = () => {
    const ssoUrl = process.env.NEXT_PUBLIC_SSO_URL?.trim();
    if (ssoUrl) {
      const callbackUrl = encodeURIComponent(`${window.location.origin}/auth/callback`);
      const separator = ssoUrl.includes('?') ? '&' : '?';
      window.location.href = `${ssoUrl}${separator}callback=${callbackUrl}`;
      return;
    }
    enterSession();
    router.push('/dashboard');
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#eef5f0] via-[#f4f7f5] to-emerald-50 px-4 py-10">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[480px] h-[480px] bg-green-300/25 rounded-full blur-3xl -top-32 -left-32 animate-blob" />
        <div className="absolute w-[420px] h-[420px] bg-emerald-400/20 rounded-full blur-3xl -bottom-24 -right-24 animate-blob animation-delay-2000" />
      </div>

      <div
        className="hidden xl:block absolute left-[max(2rem,6vw)] top-1/2 -translate-y-1/2"
        aria-hidden
      >
        <div className="relative w-52 h-52 rounded-3xl bg-white/90 shadow-xl shadow-green-900/10 p-5 ring-1 ring-white">
          <Image
            src="/images/logo-municipalidad-lamolina.png"
            alt=""
            fill
            sizes="208px"
            className="object-contain p-2"
            priority
          />
        </div>
      </div>

      <div
        className="hidden xl:block absolute right-[max(2rem,6vw)] top-1/2 -translate-y-1/2"
        aria-hidden
      >
        <div className="relative w-48 h-48 rounded-full bg-white shadow-xl shadow-green-900/10 p-5 ring-4 ring-white/80">
          <Image
            src="/images/logo-medico.png"
            alt=""
            fill
            sizes="192px"
            className="object-contain"
            priority
          />
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center text-center w-full max-w-lg">
        <div className="flex items-center justify-center gap-5 mb-8 xl:hidden">
          <div className="relative w-24 h-24 rounded-2xl bg-white shadow-lg p-2.5 shrink-0">
            <Image
              src="/images/logo-municipalidad-lamolina.png"
              alt="Municipalidad de La Molina"
              fill
              sizes="96px"
              className="object-contain"
              priority
            />
          </div>
          <div className="relative w-20 h-20 rounded-full bg-white shadow-lg p-2.5 shrink-0">
            <Image
              src="/images/logo-medico.png"
              alt="MoliRie"
              fill
              sizes="80px"
              className="object-contain"
              priority
            />
          </div>
        </div>

        <div className="rounded-3xl border border-green-100/80 bg-white/95 backdrop-blur-sm shadow-2xl shadow-green-900/10 px-10 sm:px-14 py-12 sm:py-14 w-full">
          <header className="space-y-2 mb-10">
            <h1 className="text-4xl sm:text-5xl font-bold bg-gradient-to-r from-green-800 to-emerald-600 bg-clip-text text-transparent tracking-tight">
              MoliRie
            </h1>
            <p className="text-sm text-gray-500">Sistema de Gestión Clínica</p>
            <div className="mx-auto h-1 w-14 bg-gradient-to-r from-green-500 to-emerald-400 rounded-full mt-4" />
          </header>

          <button
            type="button"
            onClick={handleIniciarSesion}
            disabled={isLoading}
            className="w-full max-w-xs mx-auto block bg-green-600 hover:bg-green-700 active:scale-[0.98] disabled:opacity-70 text-white text-base font-semibold py-4 px-8 rounded-2xl transition shadow-lg shadow-green-600/30"
          >
            {isLoading ? 'Ingresando…' : 'Iniciar sesión'}
          </button>

          <p className="mt-8 text-[11px] text-gray-400">
            {new Date().getFullYear()} MoliRie - Municipalidad de La Molina
          </p>
        </div>
      </div>
    </div>
  );
}
