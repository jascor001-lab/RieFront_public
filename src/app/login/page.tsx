'use client';

import { useState, FormEvent } from 'react';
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
        <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gray-50">

            {/* 🌿 FONDO ANIMADO */}
            <div className="absolute inset-0 z-0">

                <div className="absolute w-[400px] h-[400px] bg-green-400/30 rounded-full blur-3xl animate-blob top-[-100px] left-[-100px]" />
                <div className="absolute w-[400px] h-[400px] bg-green-500/30 rounded-full blur-3xl animate-blob animation-delay-2000 bottom-[-100px] right-[-100px]" />
                <div className="absolute w-[300px] h-[300px] bg-green-300/20 rounded-full blur-3xl animate-blob animation-delay-4000 top-[50%] left-[50%]" />

            </div>

            {/* 🌟 LOGIN */}
            <div className="relative z-10 w-full max-w-md p-[2px] rounded-3xl bg-gradient-to-br from-green-600 via-green-500 to-green-400 shadow-xl">

                <div className="bg-white/90 backdrop-blur rounded-3xl p-8 space-y-6">

                    {/* HEADER */}
                    <div className="text-center space-y-2">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-green-600 flex items-center justify-center text-white font-bold shadow-md">
                            MR
                        </div>

                        <h1 className="text-lg font-semibold text-gray-800">
                            MoliRie
                        </h1>

                        <p className="text-xs text-gray-400">
                            Sistema de Gestión Clínica
                        </p>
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

                        {/* EMAIL */}
                        <div className="space-y-1">
                            <label className="text-xs text-gray-500">
                                Correo electrónico
                            </label>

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

                        {/* PASSWORD */}
                        <div className="space-y-1">
                            <label className="text-xs text-gray-500">
                                Contraseña
                            </label>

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

                        {/* BOTÓN */}
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-green-600 hover:bg-green-700 text-white text-sm py-2 rounded-xl transition shadow-sm"
                        >
                            {isLoading ? 'Ingresando...' : 'Iniciar sesión'}
                        </button>
                    </form>

                    <p className="text-center text-xs text-gray-400">
                        © {new Date().getFullYear()} MoliRie
                    </p>

                </div>
            </div>
        </div>
    );
}