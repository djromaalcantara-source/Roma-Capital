import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatInputNumber, parseBRLInput } from '../lib/format';
import { saveRecurringRule, updateRecurringFromMonth } from '../lib/store';
import type {
  Account,
  Category,
  IncomeSource,
  RecurringKind,
  RecurringRule,
} from '../types';

interface RecurringModalProps {
  uid: string;
  open: boolean;
  editingRule: RecurringRule | null;
  effectiveMonth: string; // YYYY-MM
  accounts: Account[];
  categories: Category[];
  sources: IncomeSource[];
  onClose: () => void;
  onSaved?: (msg: string) => void;
}

export const RecurringModal: React.FC<RecurringModalProps> = ({
  uid,
  open,
  editingRule,
  effectiveMonth,
  accounts,
  categories,
  sources,
  onClose,
  onSaved,
}) => {
  const [kind, setKind] = useState<RecurringKind>('gasto_fixo_conhecido');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [estimateInput, setEstimateInput] = useState('');
  const [day1, setDay1] = useState('1');
  const [day2, setDay2] = useState('');
  const [startMonth, setStartMonth] = useState(effectiveMonth);
  const [categoryId, setCategoryId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [notes, setNotes] = useState('');
  const [applyMode, setApplyMode] = useState<'all' | 'from_month'>('from_month');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingRule) {
      setKind(editingRule.kind);
      setTitle(editingRule.title);
      setAmountInput(editingRule.hasAmount ? formatInputNumber(editingRule.amount) : '');
      setEstimateInput(editingRule.hasEstimate ? formatInputNumber(editingRule.estimatedAmount) : '');
      setDay1(String(editingRule.daysOfMonth[0] ?? 1));
      setDay2(editingRule.daysOfMonth[1] !== undefined ? String(editingRule.daysOfMonth[1]) : '');
      setStartMonth(editingRule.startMonth);
      setCategoryId(editingRule.categoryId);
      setSourceId(editingRule.sourceId);
      setAccountId(editingRule.accountId);
      setNotes(editingRule.notes);
      setApplyMode(effectiveMonth > editingRule.startMonth ? 'from_month' : 'all');
    } else {
      setKind('gasto_fixo_conhecido');
      setTitle('');
      setAmountInput('');
      setEstimateInput('');
      setDay1('10');
      setDay2('');
      setStartMonth(effectiveMonth);
      setCategoryId(categories.find((c) => c.id !== 'cat_cartoes')?.id || '');
      setSourceId(sources[0]?.id || '');
      setAccountId(accounts[0]?.id || '');
      setNotes('');
      setApplyMode('all');
    }
    setError('');
  }, [open, editingRule, effectiveMonth, accounts, categories, sources]);

  if (!open) return null;

  const isVariable = kind === 'gasto_fixo_variavel' || kind === 'fatura_cartao';
  const isIncome = kind === 'ganho_fixo';
  const isAporte = kind === 'aporte_fixo';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Informe uma descrição.');
      return;
    }

    const d1 = Number(day1);
    if (!Number.isInteger(d1) || d1 < 1 || d1 > 31) {
      setError('O dia do mês deve estar entre 1 e 31.');
      return;
    }
    const days: number[] = [d1];
    if (day2.trim()) {
      const d2 = Number(day2);
      if (!Number.isInteger(d2) || d2 < 1 || d2 > 31) {
        setError('O segundo dia deve estar entre 1 e 31.');
        return;
      }
      if (d2 !== d1) days.push(d2);
    }

    let hasAmount = false;
    let amount = 0;
    if (!isVariable) {
      const parsed = parseBRLInput(amountInput);
      if (parsed === null || parsed < 0) {
        setError('Informe um valor válido.');
        return;
      }
      hasAmount = true;
      amount = parsed;
    }

    let hasEstimate = false;
    let estimatedAmount = 0;
    if (isVariable && estimateInput.trim()) {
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
      if (editingRule && applyMode === 'from_month' && effectiveMonth > editingRule.startMonth) {
        await updateRecurringFromMonth(uid, editingRule, effectiveMonth, {
          title,
          hasAmount,
          amount,
          hasEstimate,
          estimatedAmount,
          daysOfMonth: days,
          categoryId: !isIncome && !isAporte ? categoryId : '',
          sourceId: isIncome ? sourceId : isAporte ? 'src_investimentos' : '',
          accountId,
          notes,
        });
        onSaved?.(`Regra atualizada a partir de ${effectiveMonth}, preservando o histórico.`);
      } else {
        await saveRecurringRule(uid, {
          id: editingRule?.id,
          kind,
          title,
          hasAmount,
          amount,
          hasEstimate,
          estimatedAmount,
          daysOfMonth: days,
          startMonth,
          endMonth: editingRule?.endMonth || '',
          paused: editingRule?.paused || false,
          pausedFromMonth: editingRule?.pausedFromMonth || '',
          categoryId: !isIncome && !isAporte ? categoryId : '',
          sourceId: isIncome ? sourceId : isAporte ? 'src_investimentos' : '',
          accountId,
          cardId: editingRule?.cardId || '',
          notes,
        });
        onSaved?.(editingRule ? 'Lançamento fixo atualizado.' : 'Lançamento fixo criado.');
      }
      onClose();
    } catch {
      setError('Erro ao salvar lançamento fixo.');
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
            <h2 className="text-lg font-display font-bold text-white">
              {editingRule ? 'Editar lançamento fixo' : 'Novo lançamento fixo'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Dias inexistentes em meses curtos caem no último dia do mês.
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

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {!editingRule && (
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Tipo</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as RecurringKind)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="ganho_fixo">Ganho fixo</option>
                <option value="gasto_fixo_conhecido">Gasto fixo de valor conhecido</option>
                <option value="gasto_fixo_variavel">Gasto fixo de valor variável (a informar)</option>
                <option value="aporte_fixo">Aporte fixo de investimentos</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Descrição</label>
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Ex.: Aluguel, Internet, Salário..."
              className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          {!isVariable ? (
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Valor mensal (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
                placeholder="0,00"
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                Estimativa mensal opcional para previsão (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={estimateInput}
                onChange={(e) => setEstimateInput(e.target.value)}
                placeholder="Nasce sem valor real — opcional"
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3.5 text-sm font-mono tabular-nums text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Dia 1</label>
              <input
                type="number"
                min={1}
                max={31}
                value={day1}
                onChange={(e) => setDay1(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm font-mono tabular-nums text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Dia 2 (opc.)</label>
              <input
                type="number"
                min={1}
                max={31}
                placeholder="-"
                value={day2}
                onChange={(e) => setDay2(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm font-mono tabular-nums text-white placeholder:text-zinc-600 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Mês inicial</label>
              <input
                type="month"
                value={startMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                disabled={Boolean(editingRule && applyMode === 'from_month')}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-2.5 text-sm font-mono tabular-nums text-white disabled:opacity-50 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Conta padrão</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              >
                {accounts.filter((a) => a.active).map((a) => (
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
                  {sources.filter((s) => s.active).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : !isAporte ? (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Categoria</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#17171C] border border-white/[0.1] px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                >
                  {categories.filter((c) => c.active).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          {editingRule && effectiveMonth > editingRule.startMonth && (
            <div className="rounded-xl bg-[#17171C] border border-white/[0.08] p-3 space-y-2">
              <p className="text-xs font-medium text-white">Onde aplicar a alteração?</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => setApplyMode('from_month')}
                  className={`flex-1 min-h-[40px] rounded-lg text-xs font-medium border px-3 transition-colors ${
                    applyMode === 'from_month'
                      ? 'border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]'
                      : 'border-white/[0.08] text-zinc-400 hover:text-white'
                  }`}
                >
                  Deste mês ({effectiveMonth}) e futuras
                </button>
                <button
                  type="button"
                  onClick={() => setApplyMode('all')}
                  className={`flex-1 min-h-[40px] rounded-lg text-xs font-medium border px-3 transition-colors ${
                    applyMode === 'all'
                      ? 'border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]'
                      : 'border-white/[0.08] text-zinc-400 hover:text-white'
                  }`}
                >
                  Toda a regra (desde {editingRule.startMonth})
                </button>
              </div>
            </div>
          )}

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
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
