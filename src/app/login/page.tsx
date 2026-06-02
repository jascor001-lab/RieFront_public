'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { MARCA } from '@/lib/terminologiaMoliRie';
import { allowLocalAuth } from '@/lib/security';

const LOGO_MUNI = '/images/logo-municipalidad-lamolina.png';
const LOGO_MOLIRIE = '/images/logo-medico.png';

function LogoImg({
  src,
  alt,
  size,
  rounded,
}: {
  src: string;
  alt: string;
  size: number;
  rounded?: 'box' | 'circle';
}) {
  return (
    <div
      className={`login-page__logo-box${rounded === 'circle' ? ' login-page__logo-box--molirie' : ' login-page__logo-box--muni'}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={size} height={size} className="login-page__logo-img" />
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { login, enterSession, isLoading, error, clearError, hydrateDesignSession } =
    useAuthStore();
  const modoDiseno = allowLocalAuth();
  const ssoUrl = process.env.NEXT_PUBLIC_SSO_URL?.trim();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (hydrateDesignSession()) {
      router.replace('/dashboard/citas');
    }
  }, [hydrateDesignSession, router]);

  const irAlDashboard = () => {
    router.replace('/dashboard/citas');
    window.setTimeout(() => {
      if (window.location.pathname.startsWith('/login')) {
        window.location.assign('/dashboard/citas');
      }
    }, 150);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    if (ssoUrl) {
      const callbackUrl = encodeURIComponent(`${window.location.origin}/auth/callback`);
      const separator = ssoUrl.includes('?') ? '&' : '?';
      window.location.href = `${ssoUrl}${separator}callback=${callbackUrl}`;
      return;
    }

    const correo = email.trim();
    const clave = password;

    if (correo && clave) {
      const ok = await login({ email: correo, password: clave });
      if (ok) {
        irAlDashboard();
      }
      return;
    }

    if (modoDiseno) {
      enterSession();
      irAlDashboard();
      return;
    }

    useAuthStore.setState({
      error: 'Ingrese correo y contraseña, o contacte al administrador.',
      isLoading: false,
    });
  };

  const handleEntradaRapida = () => {
    clearError();
    if (!modoDiseno) return;
    enterSession();
    irAlDashboard();
  };

  return (
    <div className="login-page">
      <div className="login-page__side login-page__side--left" aria-hidden>
        <LogoImg src={LOGO_MUNI} alt="" size={140} />
      </div>
      <div className="login-page__side login-page__side--right" aria-hidden>
        <LogoImg src={LOGO_MOLIRIE} alt="" size={130} rounded="circle" />
      </div>

      <div className="login-page__main">
        <div className="login-page__logos login-page__logos--mobile">
          <LogoImg src={LOGO_MUNI} alt="Municipalidad de La Molina" size={80} />
          <LogoImg src={LOGO_MOLIRIE} alt="MoliRie" size={72} rounded="circle" />
        </div>

        <div className="login-page__card">
          <header className="login-page__header">
            <h1 className="login-page__title">{MARCA.nombre}</h1>
            <p className="login-page__subtitle">{MARCA.subtitulo}</p>
            <p className="login-page__foco">{MARCA.foco}</p>
          </header>

          {error ? (
            <p className="login-page__alert login-page__alert--error" role="alert">
              {error}
            </p>
          ) : null}

          <form className="login-page__form" onSubmit={handleSubmit}>
            {!ssoUrl ? (
              <>
                <label className="login-page__label">
                  Correo electrónico
                  <input
                    type="email"
                    autoComplete="username"
                    className="login-page__input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@molirie.com"
                    disabled={isLoading}
                  />
                </label>
                <label className="login-page__label">
                  Contraseña
                  <input
                    type="password"
                    autoComplete="current-password"
                    className="login-page__input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                  />
                </label>
              </>
            ) : null}

            <button type="submit" disabled={isLoading} className="login-page__btn">
              {isLoading ? 'Ingresando…' : 'Iniciar sesión'}
            </button>
          </form>

          {modoDiseno && !ssoUrl ? (
            <>
              <p className="login-page__hint">
                También puede entrar sin credenciales mientras desarrolla las pantallas.
              </p>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleEntradaRapida}
                className="login-page__btn login-page__btn--secondary"
              >
                Entrar en modo diseño
              </button>
            </>
          ) : null}

          <p className="login-page__footer">
            {new Date().getFullYear()} {MARCA.nombre} · {MARCA.moliterapias}
          </p>
        </div>
      </div>
    </div>
  );
}
