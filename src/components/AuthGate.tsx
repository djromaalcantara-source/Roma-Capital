import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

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
      if (code === 'auth/popup-closed-by-user') {
        setError('Login cancelado antes da confirmação.');
      } else if (code === 'auth/popup-blocked') {
        setError('Permita janelas pop-up no navegador para entrar com Google.');
      } else {
        setError('Não foi possível entrar com sua conta Google. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#08080A] text-[#F4F4F5] flex items-center justify-center p-6">
      <main className="w-full max-w-sm flex flex-col items-center text-center space-y-6">
        <div className="space-y-4 flex flex-col items-center">
          <img
            src="/roma-capital-logo.png"
            alt="Roma Capital"
            className="w-56 sm:w-64 h-auto object-contain select-none mix-blend-lighten"
          />
          <p className="text-sm text-zinc-400 leading-relaxed max-w-xs [text-wrap:balance]">
            Controle financeiro pessoal simples, previsível e em tempo real.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={loading}
          className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-xl bg-[#FACC15] text-[#0A0A0C] font-semibold text-sm hover:bg-[#EAB308] disabled:opacity-60 transition-colors cursor-pointer"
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
          <p className="w-full text-xs text-[#F87171] bg-[#EF4444]/10 border border-[#EF4444]/25 rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}
      </main>
    </div>
  );
};
