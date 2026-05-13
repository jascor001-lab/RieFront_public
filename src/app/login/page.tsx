'use client';

import { useState, FormEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';

export default function LoginPage() {
    const router = useRouter();
    const { login, isLoading, error, clearError } = useAuthStore();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        const success = await login({ email, password });
        if (success) router.push('/dashboard');
    };

    return (
        <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gray-50 px-4 py-10">

            {/* FONDO ANIMADO */}
            <div className="absolute inset-0 z-0">
                <div className="absolute w-[400px] h-[400px] bg-green-400/30 rounded-full blur-3xl animate-blob top-[-100px] left-[-100px]" />
                <div className="absolute w-[400px] h-[400px] bg-green-500/30 rounded-full blur-3xl animate-blob animation-delay-2000 bottom-[-100px] right-[-100px]" />
                <div className="absolute w-[300px] h-[300px] bg-green-300/20 rounded-full blur-3xl animate-blob animation-delay-4000 top-[50%] left-[50%]" />
            </div>

            {/* CONTENEDOR PRINCIPAL: logos a los costados + tarjeta al centro */}
            <div className="relative z-10 w-full max-w-6xl flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-12">

                {/* LOGO MUNICIPALIDAD (izquierda en desktop, arriba en móvil) */}
                <div className="flex flex-col items-center text-center lg:flex-1 lg:max-w-xs">
                    <div className="relative w-48 h-48 lg:w-64 lg:h-64 drop-shadow-2xl animate-soft-float">
                        <Image
                            src="/images/logo-municipalidad-lamolina.png"
                            alt="Municipalidad de La Molina"
                            fill
                            sizes="(max-width: 1024px) 192px, 256px"
                            className="object-contain mix-blend-screen contrast-125 brightness-110"
                            priority
                        />
                    </div>
                </div>

                {/* TARJETA DE LOGIN (centro) */}
                <div className="w-full max-w-md p-[2px] rounded-3xl bg-gradient-to-br from-green-600 via-green-500 to-green-400 shadow-2xl shrink-0">
                    <div className="bg-white/95 backdrop-blur rounded-3xl px-8 pt-8 pb-8 space-y-5">

                        {/* HEADER */}
                        <div className="text-center space-y-2">
                            <h1 className="text-3xl font-bold bg-gradient-to-r from-green-700 to-emerald-600 bg-clip-text text-transparent">
                                MoliRie
                            </h1>
                            <p className="text-xs text-gray-500">
                                Sistema de Gestión Clínica
                            </p>
                            <div className="mx-auto h-[2px] w-12 bg-gradient-to-r from-green-500 to-emerald-400 rounded-full" />
                        </div>

                        {/* ERROR */}
                        {error && (
                            <div
                                onClick={clearError}
                                className="bg-red-50 border border-red-100 text-red-600 text-xs p-3 rounded-xl cursor-pointer"
                            >
                                {error}
                            </div>
                        )}

                        {/* FORM */}
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs text-gray-500">Correo electrónico</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                        ✉️
                                    </span>
                                    <input
                                        type="email"
                                        className="w-full pl-10 pr-3 py-2 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500"
                                        placeholder="tu@correo.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-gray-500">Contraseña</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                        🔒
                                    </span>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        className="w-full pl-10 pr-10 py-2 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500"
                                        placeholder="••••••••"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                                    >
                                        👁
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full bg-green-600 hover:bg-green-700 text-white text-sm py-2.5 rounded-xl transition shadow-sm font-medium"
                            >
                                {isLoading ? 'Ingresando...' : 'Iniciar sesión'}
                            </button>
                        </form>

                        {/* SELLO DE ORIGINALIDAD */}
                        <div className="flex items-center justify-center gap-2 pt-1">
                            <span className="inline-flex items-center gap-1.5 text-[10px] text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-full font-semibold tracking-wide">
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                >
                                    <path
                                        fillRule="evenodd"
                                        d="M12 1.5a10.5 10.5 0 100 21 10.5 10.5 0 000-21zm4.28 8.03a.75.75 0 10-1.06-1.06l-5.47 5.47-2.22-2.22a.75.75 0 10-1.06 1.06l2.75 2.75a.75.75 0 001.06 0l6-6z"
                                        clipRule="evenodd"
                                    />
                                </svg>
                                Sello de originalidad
                            </span>
                        </div>

                        <p className="text-center text-xs text-gray-400">
                            © {new Date().getFullYear()} MoliRie
                        </p>
                    </div>
                </div>

                {/* LOGO MÉDICO (derecha en desktop, abajo en móvil) */}
                <div className="flex flex-col items-center text-center lg:flex-1 lg:max-w-xs">
                    <div className="relative w-48 h-48 lg:w-64 lg:h-64 drop-shadow-2xl animate-soft-float">
                        <Image
                            src="/images/logo-medico.png"
                            alt="MoliRie - Atención clínica"
                            fill
                            sizes="(max-width: 1024px) 192px, 256px"
                            className="object-contain mix-blend-multiply contrast-110"
                            priority
                        />
                    </div>
                </div>

            </div>
        </div>
    );
}
