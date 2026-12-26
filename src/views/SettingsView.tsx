import React, { useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { AlertTriangle, LogOut, RotateCcw } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { resetValuesPreserveCatalogs } from '../lib/store';
import { PWAInstallButton } from '../components/PWAInstallButton';
import type { CreditCard, UserProfile } from '../types';

interface SettingsViewProps {
  user: User;
  profile: UserProfile | null;
  cards: CreditCard[];
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  profile,
  cards,
  onToast,
}) => {
  const [startMonth, setStartMonth] = useState(profile?.startMonth || '2027-01');
  const [confirmResetStep, setConfirmResetStep] = useState(false);
  const [resetText, setResetText] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSaveStartMonth = async () => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth)) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        startMonth,
        updatedAt: serverTimestamp(),
      });
      onToast(`Mês inicial atualizado para ${startMonth}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (resetText.trim().toUpperCase() !== 'ZERAR') return;
    setBusy(true);
    try {
      await resetValuesPreserveCatalogs(user.uid, cards, profile?.startMonth || '2027-01');
      setConfirmResetStep(false);
      setResetText('');
      onToast('Valores zerados. Contas, cartões, fontes e categorias foram preservados com faturas pendentes.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-display font-bold text-white">Ajustes</h1>
        <p className="text-xs text-zinc-400 mt-0.5">
          Conta Google, instalação no iPhone e gerenciamento dos dados.
        </p>
      </div>

      {/* Google Account */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Usuário'}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-white/[0.1] shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-[#FACC15]/15 text-[#FACC15] flex items-center justify-center font-display font-bold shrink-0">
              {(user.displayName || user.email || 'R').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{user.displayName || 'Usuário Roma Capital'}</p>
            <p className="text-xs text-zinc-400 truncate">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="min-h-[42px] px-4 rounded-xl border border-white/[0.1] text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 hover:bg-white/[0.06] whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Sair
        </button>
      </section>

      {/* PWA Install */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-3">
        <h2 className="text-sm font-display font-bold text-white">Aplicativo no iPhone / celular</h2>
        <p className="text-xs text-zinc-400 leading-relaxed">
          Adicione o Roma Capital à tela inicial para abrir em tela cheia como um app nativo, com cache offline.
        </p>
        <PWAInstallButton variant="settings" />
      </section>

      {/* Start month */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-3">
        <h2 className="text-sm font-display font-bold text-white">Início do controle financeiro</h2>
        <p className="text-xs text-zinc-400">
          Fuso horário fixo: <strong className="text-zinc-200">America/Fortaleza</strong> (datas de calendário sem conversão UTC).
        </p>
        <div className="flex items-center gap-2.5 pt-1">
          <input
            type="month"
            value={startMonth}
            onChange={(e) => setStartMonth(e.target.value)}
            className="min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm font-mono text-white focus:border-[#FACC15] focus:outline-none"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSaveStartMonth()}
            className="min-h-[42px] px-4 rounded-xl border border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15] text-xs font-semibold hover:bg-[#FACC15]/20"
          >
            Salvar mês inicial
          </button>
        </div>
      </section>

      {/* Rule 11: Zerar valores */}
      <section className="rounded-2xl bg-[#111114] border border-[#EF4444]/30 p-5 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-display font-bold text-white">Zerar valores</h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Apaga todos os <strong className="text-zinc-200">lançamentos</strong>,{' '}
              <strong className="text-zinc-200">fixos</strong> e{' '}
              <strong className="text-zinc-200">metas</strong>. Preserva integralmente suas{' '}
              <strong className="text-zinc-200">contas, cartões, fontes e categorias</strong>.
              As faturas dos cartões ativos voltam como pendentes, sem valores antigos.
            </p>
          </div>
        </div>

        {!confirmResetStep ? (
          <button
            type="button"
            onClick={() => setConfirmResetStep(true)}
            className="min-h-[44px] px-4 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#F87171] text-xs font-semibold flex items-center gap-2 hover:bg-[#EF4444]/20 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Zerar valores
          </button>
        ) : (
          <div className="rounded-xl bg-[#17171C] border border-[#EF4444]/35 p-4 space-y-3">
            <p className="text-xs text-zinc-200">
              Para confirmar esta ação irreversível, digite <strong className="text-[#F87171]">ZERAR</strong> abaixo:
            </p>
            <input
              type="text"
              placeholder="Digite ZERAR"
              value={resetText}
              onChange={(e) => setResetText(e.target.value)}
              className="w-full min-h-[42px] rounded-xl bg-[#0C0C0F] border border-white/[0.1] px-3 text-sm font-mono text-white focus:border-[#EF4444] focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmResetStep(false);
                  setResetText('');
                }}
                className="flex-1 min-h-[42px] rounded-xl border border-white/[0.1] text-xs font-medium text-zinc-300 hover:bg-white/[0.05]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy || resetText.trim().toUpperCase() !== 'ZERAR'}
                onClick={() => void handleReset()}
                className="flex-1 min-h-[42px] rounded-xl bg-[#EF4444] text-white text-xs font-semibold hover:bg-[#DC2626] disabled:opacity-40"
              >
                {busy ? 'Zerando...' : 'Confirmar e zerar'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
