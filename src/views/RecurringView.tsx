import React, { useState } from 'react';
import { CreditCard, Pause, Play, Plus, StopCircle, Edit3 } from 'lucide-react';
import { LiquidGlassCapsule } from '../components/LiquidGlassCapsule';
import { formatDateBR, formatMonthLabel } from '../lib/dates';
import { formatBRL } from '../lib/format';
import { endRecurringRule, pauseRecurringRule, resumeRecurringRule } from '../lib/store';
import type {
  Category,
  IncomeSource,
  LedgerEntry,
  RecurringRule,
} from '../types';

interface RecurringViewProps {
  uid: string;
  selectedMonth: string;
  recurrings: RecurringRule[];
  monthEntries: LedgerEntry[];
  categories: Category[];
  sources: IncomeSource[];
  onNewRecurring: () => void;
  onEditRecurring: (rule: RecurringRule) => void;
  onSelectEntry: (entry: LedgerEntry) => void;
  onGoToCards: () => void;
  onToast: (msg: string) => void;
}

export const RecurringView: React.FC<RecurringViewProps> = ({
  uid,
  selectedMonth,
  recurrings,
  monthEntries,
  categories,
  sources,
  onNewRecurring,
  onEditRecurring,
  onSelectEntry,
  onGoToCards,
  onToast,
}) => {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const srcMap = new Map(sources.map((s) => [s.id, s.name]));

  const entriesByRecurringId = new Map<string, LedgerEntry[]>();
  for (const e of monthEntries) {
    if (!e.recurringId) continue;
    const list = entriesByRecurringId.get(e.recurringId) ?? [];
    list.push(e);
    entriesByRecurringId.set(e.recurringId, list);
  }

  const [groupFilter, setGroupFilter] = useState<'all' | 'ganho_fixo' | 'aporte_fixo' | 'gasto_fixo_conhecido' | 'gasto_fixo_variavel' | 'fatura_cartao'>('all');

  const groups = [
    {
      id: 'ganho_fixo' as const,
      title: 'Ganhos fixos',
      items: recurrings.filter((r) => r.kind === 'ganho_fixo'),
      accent: 'text-[#4ADE80]',
    },
    {
      id: 'aporte_fixo' as const,
      title: 'Aportes fixos de investimentos',
      items: recurrings.filter((r) => r.kind === 'aporte_fixo'),
      accent: 'text-[#FDE047]',
    },
    {
      id: 'gasto_fixo_conhecido' as const,
      title: 'Gastos fixos conhecidos',
      items: recurrings.filter((r) => r.kind === 'gasto_fixo_conhecido'),
      accent: 'text-[#F87171]',
    },
    {
      id: 'gasto_fixo_variavel' as const,
      title: 'Gastos fixos variáveis',
      items: recurrings.filter((r) => r.kind === 'gasto_fixo_variavel'),
      accent: 'text-[#F59E0B]',
    },
    {
      id: 'fatura_cartao' as const,
      title: 'Faturas automáticas de cartões',
      items: recurrings.filter((r) => r.kind === 'fatura_cartao'),
      accent: 'text-[#FACC15]',
    },
  ];

  const visibleGroups =
    groupFilter === 'all' ? groups : groups.filter((g) => g.id === groupFilter);

  const handlePauseToggle = async (rule: RecurringRule) => {
    if (rule.paused) {
      await resumeRecurringRule(uid, rule);
      onToast(`${rule.title} retomado.`);
    } else {
      await pauseRecurringRule(uid, rule, selectedMonth);
      onToast(`${rule.title} pausado a partir de ${selectedMonth}. Histórico preservado.`);
    }
  };

  const handleEnd = async (rule: RecurringRule) => {
    await endRecurringRule(uid, rule, selectedMonth);
    onToast(`${rule.title} encerrado a partir de ${selectedMonth}. Histórico preservado.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold text-white">Fixos e recorrências</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Referência: {formatMonthLabel(selectedMonth)}. Pause, retome ou encerre sem apagar o histórico.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewRecurring}
          className="liquid-glass-cta min-h-[44px] px-4 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo fixo
        </button>
      </div>

      <LiquidGlassCapsule
        size="sm"
        scrollable
        ariaLabel="Filtrar grupos de lançamentos fixos"
        value={groupFilter}
        onChange={(id) =>
          setGroupFilter(
            id as 'all' | 'ganho_fixo' | 'aporte_fixo' | 'gasto_fixo_conhecido' | 'gasto_fixo_variavel' | 'fatura_cartao'
          )
        }
        items={[
          { id: 'all', label: 'Todos', tone: 'gold' },
          { id: 'ganho_fixo', label: 'Ganhos', tone: 'income' },
          { id: 'aporte_fixo', label: 'Aportes', tone: 'gold' },
          { id: 'gasto_fixo_conhecido', label: 'Fixos', tone: 'expense' },
          { id: 'gasto_fixo_variavel', label: 'Variáveis', tone: 'warning' },
          { id: 'fatura_cartao', label: 'Cartões', tone: 'gold' },
        ]}
        className="w-full sm:w-auto sm:inline-flex"
      />

      <div key={groupFilter} className="liquid-fade-in space-y-6">
      {visibleGroups.map((group) => (
        <section key={group.title} className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-display font-bold text-white">
              {group.title}{' '}
              <span className="text-zinc-500 font-normal">({group.items.length})</span>
            </h2>
            {group.title.includes('cartões') && (
              <button
                type="button"
                onClick={onGoToCards}
                className="text-xs font-medium text-[#FACC15] hover:underline whitespace-nowrap"
              >
                Gerenciar cartões
              </button>
            )}
          </div>

          {group.items.length === 0 ? (
            <div className="rounded-2xl bg-[#111114] border border-white/[0.06] px-4 py-5 text-xs text-zinc-500">
              Nenhum item cadastrado neste grupo.
            </div>
          ) : (
            <div className="rounded-2xl bg-[#111114] border border-white/[0.08] divide-y divide-white/[0.06]">
              {group.items.map((rule) => {
                const isCardInvoice = rule.kind === 'fatura_cartao';
                const isVariable = rule.kind === 'gasto_fixo_variavel' || isCardInvoice;
                const occs = entriesByRecurringId.get(rule.id) ?? [];
                const primaryOcc = occs[0];
                const meta = [
                  `Dia${rule.daysOfMonth.length > 1 ? 's' : ''} ${rule.daysOfMonth.join(' e ')}`,
                  rule.categoryId ? catMap.get(rule.categoryId) : rule.sourceId ? srcMap.get(rule.sourceId) : '',
                  `Início ${rule.startMonth}`,
                  rule.endMonth ? `Encerra ${rule.endMonth}` : '',
                  rule.paused ? `Pausado desde ${rule.pausedFromMonth}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <div
                    key={rule.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      rule.paused || (rule.endMonth && selectedMonth > rule.endMonth) ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 min-w-0">
                        {isCardInvoice && <CreditCard className="w-4 h-4 text-[#FACC15] shrink-0" />}
                        <p className="text-sm font-medium text-white truncate">{rule.title}</p>
                      </div>
                      <p className="text-xs text-zinc-400 tabular-nums">{meta}</p>
                      {isVariable && primaryOcc && (
                        <p className="text-xs tabular-nums">
                          {primaryOcc.isPendingValue ? (
                            <span className="text-[#F59E0B] font-medium">
                              Valor a informar · {isCardInvoice ? `Vence ${formatDateBR(primaryOcc.date)}` : formatDateBR(primaryOcc.date)}
                              {primaryOcc.hasEstimate ? ` (est. ${formatBRL(primaryOcc.estimatedAmount)})` : ''}
                            </span>
                          ) : (
                            <span className="text-zinc-300">
                              Informado no mês: <strong className="font-mono">{formatBRL(primaryOcc.amount)}</strong>
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                      {!isVariable && (
                        <span className={`text-sm font-mono font-semibold tabular-nums mr-1 ${group.accent}`}>
                          {formatBRL(rule.amount)}
                          {rule.daysOfMonth.length > 1 ? ` × ${rule.daysOfMonth.length}` : ''}
                        </span>
                      )}

                      {isVariable && primaryOcc && (
                        <button
                          type="button"
                          onClick={() => onSelectEntry(primaryOcc)}
                          className="liquid-glass-cta-soft min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          {primaryOcc.isPendingValue ? 'Informar valor' : 'Corrigir valor'}
                        </button>
                      )}

                      {!isCardInvoice && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditRecurring(rule)}
                            aria-label={`Editar ${rule.title}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-white/[0.08] text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handlePauseToggle(rule)}
                            aria-label={rule.paused ? 'Retomar' : 'Pausar'}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-white/[0.08] text-zinc-300 hover:text-[#FACC15] hover:bg-white/[0.06]"
                          >
                            {rule.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                          </button>
                          {!rule.endMonth && (
                            <button
                              type="button"
                              onClick={() => void handleEnd(rule)}
                              aria-label="Encerrar"
                              title="Encerrar a partir deste mês"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-white/[0.08] text-zinc-400 hover:text-[#F87171] hover:bg-[#EF4444]/10"
                            >
                              <StopCircle className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ))}
      </div>
    </div>
  );
};
