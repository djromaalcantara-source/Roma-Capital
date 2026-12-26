import React, { useState } from 'react';
import { X } from 'lucide-react';
import { parseBRLInput } from '../lib/format';
import { isValidCalendarDate } from '../lib/dates';
import { createManualTransaction } from '../lib/store';
import type { Account, Category, IncomeSource } from '../types';

interface NewEntryModalProps {
  uid: string;
  open: boolean;
  defaultDate: string;
  accounts: Account[];
  categories: Category[];
  sources: IncomeSource[];
  onClose: () => void;
  onSaved?: (msg: string) => void;
}

type ManualKind = 'gasto_avulso' | 'ganho_avulso' | 'transferencia';

export const NewEntryModal: React.FC<NewEntryModalProps> = ({
  uid,
  open,
  defaultDate,
  accounts,
  categories,
  sources,
  onClose,
  onSaved,
}) => {
  const [kind, setKind] = useState<ManualKind>('gasto_avulso');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [sourceId, setSourceId] = useState(sources[0]?.id || '');
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id || accounts[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const activeAccounts = accounts.filter((a) => a.active);
  const activeCategories = categories.filter((c) => c.active && c.id !== 'cat_cartoes');
  const activeSources = sources.filter((s) => s.active);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsed = parseBRLInput(amountInput);
    if (parsed === null || parsed <= 0) {
      setError('Informe um valor maior que zero.');
      return;
    }
    if (!isValidCalendarDate(date)) {
      setError('Informe uma data válida.');
      return;
    }
    if (!title.trim()) {
      setError('Informe uma descrição.');
      return;
    }
    if (kind === 'transferencia' && (!accountId || !toAccountId || accountId === toAccountId)) {
      setError('Escolha contas de origem e destino diferentes para transferir.');
      return;
    }

    setSaving(true);
    try {
      await createManualTransaction(uid, {
        kind,
        title: title.trim(),
        date,
        amount: parsed,
        categoryId: kind === 'gasto_avulso' ? categoryId || activeCategories[0]?.id || '' : '',
        sourceId: kind === 'ganho_avulso' ? sourceId || activeSources[0]?.id || '' : '',
        accountId: accountId || activeAccounts[0]?.id || '',
        toAccountId: kind === 'transferencia' ? toAccountId : '',
        notes,
      });
      setTitle('');
      setAmountInput('');
      setNotes('');
      onSaved?.('Lançamento registrado.');
      onClose();
    } catch {
      setError('Erro ao salvar lançamento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#111114] border border-white/[0.1] p-5 sm:p-6 pb-safe">
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-display font-bold text-white">Novo lançamento</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              A realização acontece automaticamente conforme a data.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive segmented type selector */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#17171C] mb-5">
          {(
            [
              { id: 'gasto_avulso', label: 'Gasto' },
              { id: 'ganho_avulso', label: 'Ganho' },
              { id: 'transferencia', label: 'Transferência' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                kind === item.id
                  ? item.id === 'ganho_avulso'
                    ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                    : item.id === 'gasto_avulso'
                    ? 'bg-[#EF4444]/20 text-[#F87171]'
                    : 'bg-[#FACC15]/20 text-[#FACC15]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Valor (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Descrição</label>
            <input
              type="text"
              maxLength={120}
              placeholder={
                kind === 'transferencia'
                  ? 'Ex.: Transferência para reserva'
                  : kind === 'ganho_avulso'
                  ? 'Ex.: Show fim de semana'
                  : 'Ex.: Farmácia, mercado...'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          {kind === 'transferencia' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Conta de origem</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                >
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Conta de destino</label>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                >
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Conta</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                >
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              {kind === 'ganho_avulso' ? (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Fonte</label>
                  <select
                    value={sourceId}
                    onChange={(e) => setSourceId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                  >
                    {activeSources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Categoria</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                  >
                    {activeCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {kind === 'gasto_avulso' && (
            <p className="text-[11px] text-zinc-500">
              Compras no cartão não entram aqui: informe somente o valor total na fatura mensal do cartão.
            </p>
          )}
          {kind === 'transferencia' && (
            <p className="text-[11px] text-zinc-500">
              Transferências entre contas próprias não são contabilizadas como ganho nem gasto.
            </p>
          )}

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Observações (opcional)</label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none resize-none"
            />
          </div>

          {error && <p className="text-xs text-[#F87171]">{error}</p>}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-xl border border-white/[0.1] text-sm font-medium text-zinc-300 hover:bg-white/[0.05]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] flex-1 rounded-xl bg-[#FACC15] text-[#0A0A0C] text-sm font-semibold hover:bg-[#EAB308] disabled:opacity-60"
            >
              {saving ? 'Salvando...' : 'Adicionar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
