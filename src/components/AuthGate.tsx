import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

const SILENT_AUTH_CODES = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

function getFriendlyGoogleAuthError(code: string): string {
  switch (code) {
    case 'auth/popup-blocked':
      return 'O pop-up de login foi bloqueado pelo navegador. Libere pop-ups para este site e tente novamente.';
    case 'auth/unauthorized-domain':
      return 'Este domínio ainda não está autorizado para login com Google no Firebase.';
    case 'auth/network-request-failed':
      return 'Sem conexão com a internet. Verifique sua rede e tente novamente.';
    case 'auth/operation-not-allowed':
      return 'O login com Google não está ativado no Firebase Authentication.';
    default:
      return 'Não foi possível entrar com sua conta Google. Tente novamente.';
  }
}

export const AuthGate: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (SILENT_AUTH_CODES.has(code)) {
        return;
      }
      setError(getFriendlyGoogleAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#08080A] text-[#F4F4F5] flex items-center justify-center p-6">
      <main className="w-full max-w-sm flex flex-col items-center text-center space-y-6 liquid-fade-in">
        <div className="space-y-4 flex flex-col items-center">
          <div className="liquid-glass-logo-frame rounded-[28px] px-7 py-6">
            <img
              src="/roma-capital-logo.png"
              alt="Roma Capital"
              className="w-52 sm:w-60 h-auto object-contain select-none mix-blend-lighten"
            />
          </div>
          <p className="text-sm text-zinc-400 leading-relaxed max-w-xs [text-wrap:balance]">
            Controle financeiro pessoal simples, previsível e em tempo real.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={loading}
          className="liquid-glass-cta w-full min-h-[48px] flex items-center justify-center gap-3 rounded-2xl font-semibold text-sm disabled:opacity-60 cursor-pointer"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#0A0A0C"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
            />
          </svg>
          {loading ? 'Conectando...' : 'Entrar com Google'}
        </button>

        {error && (
          <p
            role="alert"
            className="w-full text-xs text-[#F87171] bg-[#EF4444]/10 border border-[#EF4444]/30 backdrop-blur-md rounded-2xl px-4 py-3 leading-relaxed"
          >
            {error}
          </p>
        )}
      </main>
    </div>
  );
};
