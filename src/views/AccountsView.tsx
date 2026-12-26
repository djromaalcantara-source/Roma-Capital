import React, { useState } from 'react';
import { CreditCard as CardIcon, Edit3, Plus, Target, Trash2, Wallet, X } from 'lucide-react';
import { formatDateBR } from '../lib/dates';
import { formatBRL, formatInputNumber, formatPercent, parseBRLInput } from '../lib/format';
import type { AccountBalanceInfo, CardMetrics } from '../lib/ledger';
import {
  deactivateOrEndCard,
  deleteAccount,
  deleteCategory,
  deleteGoal,
  deleteSource,
  saveAccount,
  saveCategory,
  saveCreditCard,
  saveGoal,
  saveSource,
} from '../lib/store';
import {
  ACCOUNT_TYPE_LABELS,
  type Account,
  type AccountType,
  type Category,
  type CreditCard,
  type Goal,
  type IncomeSource,
} from '../types';

interface AccountsViewProps {
  uid: string;
  selectedMonth: string;
  accountBalances: AccountBalanceInfo[];
  cardMetrics: CardMetrics[];
  accounts: Account[];
  categories: Category[];
  sources: IncomeSource[];
  goals: Goal[];
  onToast: (msg: string) => void;
}

const COLOR_OPTIONS = ['#FACC15', '#F59E0B', '#EF4444', '#A855F7', '#38BDF8', '#22C55E', '#FB923C', '#EC4899'];

export const AccountsView: React.FC<AccountsViewProps> = ({
  uid,
  selectedMonth,
  accountBalances,
  cardMetrics,
  accounts,
  categories,
  sources,
  goals,
  onToast,
}) => {
  // Modal states
  const [accModal, setAccModal] = useState<{ open: boolean; editing: Account | null }>({ open: false, editing: null });
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('corrente');
  const [accBalance, setAccBalance] = useState('0,00');

  const [cardModal, setCardModal] = useState<{ open: boolean; editing: CreditCard | null }>({ open: false, editing: null });
  const [cName, setCName] = useState('');
  const [cLimit, setCLimit] = useState('');
  const [cClosing, setCClosing] = useState('15');
  const [cDue, setCDue] = useState('22');
  const [cAccount, setCAccount] = useState('');
  const [cColor, setCColor] = useState('#FACC15');

  const [newSourceName, setNewSourceName] = useState('');
  const [editingSource, setEditingSource] = useState<IncomeSource | null>(null);

  const [catModal, setCatModal] = useState<{ open: boolean; editing: Category | null }>({ open: false, editing: null });
  const [catName, setCatName] = useState('');
  const [catCap, setCatCap] = useState('');
  const [catColor, setCatColor] = useState('#F59E0B');

  const [goalModal, setGoalModal] = useState<{ open: boolean; editing: Goal | null }>({ open: false, editing: null });
  const [gTitle, setGTitle] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gCurrent, setGCurrent] = useState('0,00');
  const [gDate, setGDate] = useState('');
  const [gNotes, setGNotes] = useState('');

  const [error, setError] = useState('');

  // Open helpers
  const openAccountModal = (acc: Account | null) => {
    setAccName(acc?.name || '');
    setAccType(acc?.type || 'corrente');
    setAccBalance(acc ? formatInputNumber(acc.initialBalance) : '0,00');
    setError('');
    setAccModal({ open: true, editing: acc });
  };

  const submitAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseBRLInput(accBalance);
    if (parsed === null || !accName.trim()) {
      setError('Informe nome e saldo inicial válido.');
      return;
    }
    await saveAccount(uid, {
      id: accModal.editing?.id,
      name: accName,
      type: accType,
      initialBalance: parsed,
      active: true,
    });
    setAccModal({ open: false, editing: null });
    onToast(accModal.editing ? 'Conta atualizada.' : 'Conta criada.');
  };

  const openCardModal = (card: CreditCard | null) => {
    setCName(card?.name || '');
    setCLimit(card ? formatInputNumber(card.limit) : '');
    setCClosing(String(card?.closingDay ?? 13));
    setCDue(String(card?.dueDay ?? 20));
    setCAccount(card?.accountId || accounts[0]?.id || '');
    setCColor(card?.color || '#FACC15');
    setError('');
    setCardModal({ open: true, editing: card });
  };

  const submitCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const lim = parseBRLInput(cLimit);
    const cd = Number(cClosing);
    const dd = Number(cDue);
    if (!cName.trim() || lim === null || lim < 0 || !Number.isInteger(cd) || cd < 1 || cd > 31 || !Number.isInteger(dd) || dd < 1 || dd > 31) {
      setError('Verifique nome, limite e dias de fechamento/vencimento (1 a 31).');
      return;
    }
    await saveCreditCard(uid, {
      id: cardModal.editing?.id,
      name: cName,
      limit: lim,
      closingDay: cd,
      dueDay: dd,
      accountId: cAccount || accounts[0]?.id || '',
      active: true,
      color: cColor,
      effectiveMonth: selectedMonth,
      existing: cardModal.editing || undefined,
    });
    setCardModal({ open: false, editing: null });
    onToast(cardModal.editing ? 'Cartão atualizado e faturas futuras sincronizadas.' : 'Cartão criado com fatura mensal automática.');
  };

  const submitSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim()) return;
    await saveSource(uid, { id: editingSource?.id, name: newSourceName, active: true });
    setNewSourceName('');
    setEditingSource(null);
    onToast(editingSource ? 'Fonte atualizada.' : 'Fonte adicionada.');
  };

  const openCatModal = (cat: Category | null) => {
    setCatName(cat?.name || '');
    setCatCap(cat && cat.monthlyCap > 0 ? formatInputNumber(cat.monthlyCap) : '');
    setCatColor(cat?.color || '#F59E0B');
    setError('');
    setCatModal({ open: true, editing: cat });
  };

  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      setError('Informe o nome da categoria.');
      return;
    }
    let cap = 0;
    if (catCap.trim()) {
      const parsed = parseBRLInput(catCap);
      if (parsed === null || parsed < 0) {
        setError('Informe um teto válido.');
        return;
      }
      cap = parsed;
    }
    await saveCategory(uid, {
      id: catModal.editing?.id,
      name: catName,
      monthlyCap: cap,
      color: catColor,
      active: true,
    });
    setCatModal({ open: false, editing: null });
    onToast(catModal.editing ? 'Categoria atualizada.' : 'Categoria criada.');
  };

  const openGoalModal = (goal: Goal | null) => {
    setGTitle(goal?.title || '');
    setGTarget(goal ? formatInputNumber(goal.targetAmount) : '');
    setGCurrent(goal ? formatInputNumber(goal.currentAmount) : '0,00');
    setGDate(goal?.targetDate || '');
    setGNotes(goal?.notes || '');
    setError('');
    setGoalModal({ open: true, editing: goal });
  };

  const submitGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseBRLInput(gTarget);
    const current = parseBRLInput(gCurrent) ?? 0;
    if (!gTitle.trim() || target === null || target <= 0) {
      setError('Informe título e valor-alvo maior que zero.');
      return;
    }
    await saveGoal(uid, {
      id: goalModal.editing?.id,
      title: gTitle,
      targetAmount: target,
      currentAmount: Math.max(0, current),
      targetDate: gDate,
      notes: gNotes,
      active: true,
    });
    setGoalModal({ open: false, editing: null });
    onToast(goalModal.editing ? 'Meta atualizada.' : 'Meta criada.');
  };

  return (
    <div className="space-y-8">
      {/* Contas */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-display font-bold text-white">Contas e cartões</h1>
            <p className="text-xs text-zinc-400 mt-0.5">Gerencie contas, limites, fontes, categorias e metas.</p>
          </div>
          <button
            type="button"
            onClick={() => openAccountModal(null)}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#FACC15] text-[#0A0A0C] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#EAB308] whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Nova conta
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accountBalances.map(({ account, realizedBalance, projectedBalance }) => (
            <div key={account.id} className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Wallet className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{account.name}</p>
                    <p className="text-[11px] text-zinc-400">{ACCOUNT_TYPE_LABELS[account.type]}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openAccountModal(account)}
                    aria-label="Editar conta"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {accountBalances.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void deleteAccount(uid, account.id).then(() => onToast('Conta removida.'))}
                      aria-label="Excluir conta"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#F87171] hover:bg-[#EF4444]/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-white/[0.06] tabular-nums">
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-400">Saldo realizado</span>
                  <span className="font-mono font-semibold text-white">{formatBRL(realizedBalance)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-400">Previsto conhecido</span>
                  <span className="font-mono text-[#FACC15]">{formatBRL(projectedBalance)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Cartões de crédito */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-display font-bold text-white">Cartões de crédito</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Apenas o valor total da fatura no fechamento é informado. Valor informado não vencido conta como usado do limite.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCardModal(null)}
            className="min-h-[42px] px-3.5 rounded-xl border border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#FACC15]/20 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Novo cartão
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cardMetrics.map((m) => (
            <div
              key={m.card.id}
              className={`rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-4 ${
                !m.card.active ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CardIcon className="w-5 h-5 shrink-0" style={{ color: m.card.color || '#FACC15' }} />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {m.card.name} {!m.card.active && <span className="text-xs font-normal text-zinc-400">(Desativado)</span>}
                    </p>
                    <p className="text-xs text-zinc-400 tabular-nums">
                      Fecha dia {m.card.closingDay} · Vence dia {m.card.dueDay}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openCardModal(m.card)}
                    aria-label="Editar cartão"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {m.card.active && (
                    <button
                      type="button"
                      onClick={() =>
                        void deactivateOrEndCard(uid, m.card, selectedMonth).then(() =>
                          onToast(`Cartão ${m.card.name} desativado; faturas futuras encerradas preservando histórico.`)
                        )
                      }
                      aria-label="Desativar cartão"
                      title="Desativar cartão e encerrar faturas futuras"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#F87171] hover:bg-[#EF4444]/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-zinc-400">Em aberto / usado do limite</span>
                  <span className="font-mono text-[#F59E0B] font-semibold">
                    {formatBRL(m.usedOpenAmount)} ({formatPercent(m.usagePercent, 0)})
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${m.usagePercent}%`,
                      backgroundColor: m.usagePercent > 80 ? '#EF4444' : m.card.color || '#FACC15',
                    }}
                  />
                </div>
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-zinc-500">Limite total: {formatBRL(m.card.limit)}</span>
                  <span className="text-zinc-300 font-mono">Disp.: {formatBRL(m.availableLimit)}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex flex-wrap justify-between gap-2 text-[11px] text-zinc-400 tabular-nums">
                <span>Próx. fechamento: {formatDateBR(m.nextClosingDate)}</span>
                <span className="text-zinc-200 font-medium">Próx. vencimento: {formatDateBR(m.nextDueDate)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Fontes de ganho & Categorias */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-4">
          <h2 className="text-sm font-display font-bold text-white">Fontes de ganho</h2>
          <form onSubmit={(e) => void submitSource(e)} className="flex gap-2">
            <input
              type="text"
              placeholder="Nova fonte..."
              value={newSourceName}
              onChange={(e) => setNewSourceName(e.target.value)}
              className="flex-1 min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[42px] px-3.5 rounded-xl bg-[#FACC15] text-[#0A0A0C] text-xs font-semibold hover:bg-[#EAB308] whitespace-nowrap"
            >
              {editingSource ? 'Salvar' : 'Adicionar'}
            </button>
          </form>

          <div className="divide-y divide-white/[0.06]">
            {sources.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-sm text-zinc-200 truncate">{s.name}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSource(s);
                      setNewSourceName(s.name);
                    }}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                    aria-label="Editar fonte"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSource(uid, s.id).then(() => onToast('Fonte removida.'))}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#F87171] hover:bg-[#EF4444]/10"
                    aria-label="Excluir fonte"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-display font-bold text-white">Categorias e tetos opcionais</h2>
            <button
              type="button"
              onClick={() => openCatModal(null)}
              className="min-h-[38px] px-3 rounded-xl border border-white/[0.1] text-xs font-medium text-white hover:bg-white/[0.06] flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
              Categoria
            </button>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {categories.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-zinc-200 truncate">{c.name}</p>
                  <p className="text-[11px] text-zinc-500 tabular-nums">
                    {c.monthlyCap > 0 ? `Teto mensal: ${formatBRL(c.monthlyCap)}` : 'Sem teto definido'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openCatModal(c)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                    aria-label="Editar categoria"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {c.id !== 'cat_cartoes' && (
                    <button
                      type="button"
                      onClick={() => void deleteCategory(uid, c.id).then(() => onToast('Categoria removida.'))}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#F87171] hover:bg-[#EF4444]/10"
                      aria-label="Excluir categoria"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Metas opcionais */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#FACC15]" />
            <h2 className="text-sm font-display font-bold text-white">Metas financeiras (opcionais)</h2>
          </div>
          <button
            type="button"
            onClick={() => openGoalModal(null)}
            className="min-h-[38px] px-3 rounded-xl border border-white/[0.1] text-xs font-medium text-white hover:bg-white/[0.06] flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
            Nova meta
          </button>
        </div>

        {goals.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4">Nenhuma meta cadastrada ainda.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {goals.map((g) => {
              const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
              return (
                <div key={g.id} className="rounded-xl bg-[#17171C] border border-white/[0.06] p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{g.title}</p>
                      {g.targetDate && (
                        <p className="text-[11px] text-zinc-400 tabular-nums">Prazo: {formatDateBR(g.targetDate)}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openGoalModal(g)}
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteGoal(uid, g.id).then(() => onToast('Meta excluída.'))}
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#F87171]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-mono text-[#FACC15]">{formatBRL(g.currentAmount)}</span>
                    <span className="font-mono text-zinc-400">
                      {formatBRL(g.targetAmount)} ({formatPercent(pct, 0)})
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                    <div className="h-full rounded-full bg-[#FACC15]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Account modal */}
      {accModal.open && (
        <ModalFrame title={accModal.editing ? 'Editar conta' : 'Nova conta'} onClose={() => setAccModal({ open: false, editing: null })}>
          <form onSubmit={(e) => void submitAccount(e)} className="space-y-4">
            <input
              type="text"
              placeholder="Nome da conta"
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              required
            />
            <select
              value={accType}
              onChange={(e) => setAccType(e.target.value as AccountType)}
              className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
            >
              {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Saldo inicial (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            {error && <p className="text-xs text-[#F87171]">{error}</p>}
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#FACC15] text-[#0A0A0C] text-sm font-semibold hover:bg-[#EAB308]">
              Salvar conta
            </button>
          </form>
        </ModalFrame>
      )}

      {/* Card modal */}
      {cardModal.open && (
        <ModalFrame title={cardModal.editing ? 'Editar cartão' : 'Novo cartão'} onClose={() => setCardModal({ open: false, editing: null })}>
          <form onSubmit={(e) => void submitCard(e)} className="space-y-4">
            <input
              type="text"
              placeholder="Nome do cartão (ex.: Nubank)"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              required
            />
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Limite total (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                value={cLimit}
                onChange={(e) => setCLimit(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Dia de fechamento</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={cClosing}
                  onChange={(e) => setCClosing(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Dia de vencimento</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={cDue}
                  onChange={(e) => setCDue(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Conta de débito da fatura</label>
              <select
                value={cAccount}
                onChange={(e) => setCAccount(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCColor(hex)}
                  aria-label={`Cor ${hex}`}
                  className={`w-7 h-7 rounded-full border-2 ${cColor === hex ? 'border-white scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            {error && <p className="text-xs text-[#F87171]">{error}</p>}
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#FACC15] text-[#0A0A0C] text-sm font-semibold hover:bg-[#EAB308]">
              Salvar cartão
            </button>
          </form>
        </ModalFrame>
      )}

      {/* Category modal */}
      {catModal.open && (
        <ModalFrame title={catModal.editing ? 'Editar categoria' : 'Nova categoria'} onClose={() => setCatModal({ open: false, editing: null })}>
          <form onSubmit={(e) => void submitCategory(e)} className="space-y-4">
            <input
              type="text"
              placeholder="Nome da categoria"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              required
            />
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Teto mensal opcional (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Vazio = sem teto"
                value={catCap}
                onChange={(e) => setCatCap(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCatColor(hex)}
                  className={`w-7 h-7 rounded-full border-2 ${catColor === hex ? 'border-white scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            {error && <p className="text-xs text-[#F87171]">{error}</p>}
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#FACC15] text-[#0A0A0C] text-sm font-semibold hover:bg-[#EAB308]">
              Salvar categoria
            </button>
          </form>
        </ModalFrame>
      )}

      {/* Goal modal */}
      {goalModal.open && (
        <ModalFrame title={goalModal.editing ? 'Editar meta' : 'Nova meta'} onClose={() => setGoalModal({ open: false, editing: null })}>
          <form onSubmit={(e) => void submitGoal(e)} className="space-y-4">
            <input
              type="text"
              placeholder="Título da meta"
              value={gTitle}
              onChange={(e) => setGTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Valor-alvo (R$)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={gTarget}
                  onChange={(e) => setGTarget(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Acumulado (R$)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={gCurrent}
                  onChange={(e) => setGCurrent(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Prazo opcional</label>
              <input
                type="date"
                value={gDate}
                onChange={(e) => setGDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Observações (opcional)"
              value={gNotes}
              onChange={(e) => setGNotes(e.target.value)}
              className="w-full rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 py-2 text-sm text-white focus:border-[#FACC15] focus:outline-none resize-none"
            />
            {error && <p className="text-xs text-[#F87171]">{error}</p>}
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#FACC15] text-[#0A0A0C] text-sm font-semibold hover:bg-[#EAB308]">
              Salvar meta
            </button>
          </form>
        </ModalFrame>
      )}
    </div>
  );
};

const ModalFrame: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({
  title,
  onClose,
  children,
}) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
    <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#111114] border border-white/[0.1] p-5 sm:p-6 pb-safe space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-display font-bold text-white">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </div>
  </div>
);
