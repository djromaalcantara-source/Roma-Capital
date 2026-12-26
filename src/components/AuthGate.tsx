import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';
import { ShieldCheck, CalendarClock, CreditCard, FileSpreadsheet } from 'lucide-react';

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
    <div className="min-h-dvh bg-[#08080A] text-[#F4F4F5] flex flex-col justify-between p-6 md:p-10">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <BrandLogo />
      </div>

      <main className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center my-12">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#FACC15]">
            Controle financeiro pessoal
          </p>
          <h1 className="text-4xl sm:text-5xl font-display font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
            Previsão real do seu dinheiro, sem lançamentos duplicados.
          </h1>
          <p className="text-base text-zinc-400 leading-relaxed max-w-xl">
            Organize ganhos fixos, despesas, aportes de investimentos e faturas de cartão fechadas com
            realização automática por data no fuso de Fortaleza.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="flex items-start gap-3">
              <CalendarClock className="w-5 h-5 text-[#FACC15] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-white">Realização pela data</h2>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Data passada ou de hoje entra no saldo automaticamente; futuras ficam agendadas.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CreditCard className="w-5 h-5 text-[#FACC15] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-white">Cartões por fatura fechada</h2>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Informe apenas o total no fechamento. Sem compras soltas nem duplicação.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#FACC15] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-white">Dados isolados por conta</h2>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Cada usuário Google acessa exclusivamente os próprios registros protegidos por UID.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-5 h-5 text-[#FACC15] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-white">Relatórios em PDF, CSV e Excel</h2>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Fechamento mensal detalhado com alertas claros de previsão incompleta.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-7 sm:p-8 space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-display font-bold text-white">Acessar sua conta</h2>
              <p className="text-sm text-zinc-400">
                Entre com sua conta Google para sincronizar seus dados em tempo real.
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
              <p className="text-xs text-[#F87171] bg-[#EF4444]/10 border border-[#EF4444]/25 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            <p className="text-xs text-zinc-500 leading-relaxed">
              No primeiro acesso, os cadastros iniciais de janeiro/2027 são configurados automaticamente
              com saldos zerados.
            </p>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto flex items-center justify-between text-xs text-zinc-500">
        <span>Roma Capital</span>
        <span>America/Fortaleza</span>
      </footer>
    </div>
  );
};
