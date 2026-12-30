import React, { useEffect, useState } from 'react';
import { X, Trash2, AlertCircle, Repeat } from 'lucide-react';
import { formatBRL, formatInputNumber, parseBRLInput } from '../lib/format';
import { formatDateBR, isValidCalendarDate } from '../lib/dates';
import { deleteOccurrence, upsertOccurrenceValue } from '../lib/store';
import {
  KIND_LABELS,
  type Account,
  type Category,
  type IncomeSource,
  type LedgerEntry,
} from '../types';

interface OccurrenceModalProps {
  uid: string;
  entry: LedgerEntry | null;
  accounts: Account[];
  categories: Category[];
  sources: IncomeSource[];
  onClose: () => void;
  onEditRecurring?: (recurringId: string, fromMonth: string) => void;
  onSaved?: (msg: string) => void;
}

export const OccurrenceModal: React.FC<OccurrenceModalProps> = ({
  uid,
  entry,
  accounts,
  categories,
  sources,
  onClose,
  onEditRecurring,
  onSaved,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [estimateInput, setEstimateInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!entry) return;
    setTitle(entry.title);
    setDate(entry.date);
    setAmountInput(entry.hasAmount ? formatInputNumber(entry.amount) : '');
    setEstimateInput(entry.hasEstimate ? formatInputNumber(entry.estimatedAmount) : '');
    setCategoryId(entry.categoryId);
    setSourceId(entry.sourceId);
    setAccountId(entry.accountId);
    setNotes(entry.notes);
    setError('');
    setConfirmDelete(false);
  }, [entry]);

  if (!entry) return null;

  const isVariable = entry.kind === 'gasto_fixo_variavel' || entry.kind === 'fatura_cartao';
  const isIncome = entry.kind === 'ganho_fixo' || entry.kind === 'ganho_avulso';
  const isTransfer = entry.kind === 'transferencia';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Informe uma descrição.');
      return;
    }
    if (!isValidCalendarDate(date)) {
      setError('Informe uma data válida.');
      return;
    }

    let hasAmount = false;
    let amount = 0;
    if (amountInput.trim() !== '') {
      const parsed = parseBRLInput(amountInput);
      if (parsed === null || parsed < 0) {
        setError('Informe um valor numérico válido.');
        return;
      }
      hasAmount = true;
      amount = parsed;
    } else if (!isVariable) {
      setError('Informe o valor deste lançamento.');
      return;
    }

    let hasEstimate = false;
    let estimatedAmount = 0;
    if (isVariable && estimateInput.trim() !== '') {
      const parsedEst = parseBRLInput(estimateInput);
      if (parsedEst === null || parsedEst < 0) {
        setError('Informe uma estimativa válida.');
        return;
      }
      hasEstimate = true;
      estimatedAmount = parsedEst;
    }

    setSaving(true);
    try {
      await upsertOccurrenceValue(uid, entry, {
        hasAmount,
        amount,
        hasEstimate,
        estimatedAmount,
        title,
        date,
        categoryId,
        sourceId,
        accountId,
        notes,
      });
      onSaved?.(
        isVariable && hasAmount
          ? `${title.trim()} atualizado para ${formatBRL(amount)} sem duplicar.`
          : 'Lançamento atualizado.'
      );
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setError('Sem permissão para salvar no banco de dados. Saia e entre novamente com sua conta Google.');
      } else if (msg.toLowerCase().includes('offline') || msg.toLowerCase().includes('network')) {
        setError('Sem conexão com a internet. Verifique sua rede e tente novamente.');
      } else {
        setError('Não foi possível salvar. Tente novamente.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError('');
    try {
      await deleteOccurrence(uid, entry);
      onSaved?.('Ocorrência excluída.');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setError('Sem permissão para excluir no banco de dados. Saia e entre novamente.');
      } else {
        setError('Erro ao excluir ocorrência.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#111114] border border-white/[0.1] p-5 sm:p-6 pb-safe">
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="min-w-0">
            <p className="text-xs text-[#FACC15] font-medium">
              {KIND_LABELS[entry.kind]} · {entry.isPendingValue ? 'Valor a informar' : entry.status === 'realizado' ? 'Realizado' : 'Agendado'}
            </p>
            <h2 className="text-lg font-display font-bold text-white truncate mt-0.5">{entry.title}</h2>
            {entry.isInvoice && entry.closingDate && (
              <p className="text-xs text-zinc-400 mt-1">
                Fechamento: {formatDateBR(entry.closingDate)} · Vencimento pertence a {entry.dueMonth}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isVariable && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/25 p-3 text-xs text-[#FCD34D]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {entry.hasAmount
                ? 'Editar o valor corrige esta mesma ocorrência, sem criar duplicidade.'
                : 'Enquanto estiver sem valor, fica fora do saldo realizado e a previsão do mês permanece marcada como incompleta.'}
            </span>
          </div>
        )}

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                {isVariable ? 'Valor total informado (R$)' : 'Valor (R$)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder={isVariable ? 'Deixe vazio se pendente' : '0,00'}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                autoFocus={entry.isPendingValue}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                {entry.isInvoice ? 'Data de vencimento' : 'Data'}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          {isVariable && (
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                Estimativa opcional para previsão (R$) — exibida como estimada
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex.: 280,00"
                value={estimateInput}
                onChange={(e) => setEstimateInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Descrição</label>
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Conta</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="">Sem conta</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            {isIncome ? (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Fonte</label>
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="">Sem fonte</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : !isTransfer && entry.kind !== 'aporte_fixo' ? (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Categoria</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="">Sem categoria</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Observações</label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none resize-none"
            />
          </div>

          {error && <p className="text-xs text-[#F87171]">{error}</p>}

          {entry.recurringId && !entry.isInvoice && onEditRecurring && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditRecurring(entry.recurringId, entry.dueMonth);
              }}
              className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] text-xs font-medium text-zinc-200 hover:bg-white/[0.07] transition-colors"
            >
              <Repeat className="w-3.5 h-3.5 text-[#FACC15]" />
              Editar esta e as ocorrências futuras
            </button>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
                aria-label="Excluir ocorrência"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#EF4444]/30 text-[#F87171] hover:bg-[#EF4444]/10 transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={saving}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#EF4444] text-white text-xs font-semibold hover:bg-[#DC2626] transition-colors whitespace-nowrap shrink-0"
              >
                Confirmar exclusão
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-xl border border-white/[0.1] text-sm font-medium text-zinc-300 hover:bg-white/[0.05] transition-colors"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={saving}
              className="liquid-glass-cta min-h-[44px] flex-1 rounded-2xl text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Salvando...' : isVariable && !entry.hasAmount && amountInput.trim() ? 'Informar valor' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
