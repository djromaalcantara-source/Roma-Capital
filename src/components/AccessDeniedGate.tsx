import React from 'react';
import { signOut } from 'firebase/auth';
import { LogOut, ShieldAlert } from 'lucide-react';
import { auth } from '../lib/firebase';

interface AccessDeniedGateProps {
  email: string | null;
}

export const AccessDeniedGate: React.FC<AccessDeniedGateProps> = ({ email }) => {
  return (
    <div className="min-h-dvh bg-[#08080A] text-[#F4F4F5] flex items-center justify-center p-6">
      <main className="w-full max-w-sm flex flex-col items-center text-center space-y-6">
        <img
          src="/roma-capital-logo.png"
          alt="Roma Capital"
          className="w-44 h-auto object-contain select-none mix-blend-lighten"
        />

        <div className="w-full rounded-2xl bg-[#111114] border border-white/[0.08] p-6 space-y-3">
          <div className="flex justify-center">
            <ShieldAlert className="w-7 h-7 text-[#F59E0B]" />
          </div>
          <h1 className="text-lg font-display font-bold text-white">Acesso restrito</h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            A conta <strong className="text-zinc-200 break-all">{email || 'conectada'}</strong> ainda não tem permissão para entrar no Roma Capital.
          </p>
          <p className="text-xs text-zinc-500">
            Solicite ao administrador que libere seu e-mail em Ajustes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] text-sm font-semibold text-zinc-200 hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sair e trocar de conta
        </button>
      </main>
    </div>
  );
};
