import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  ChevronRight,
  Plus,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateBR, formatDayMonthBR, formatMonthLabel } from '../lib/dates';
import { formatBRL, formatPercent } from '../lib/format';
import type { InAppAlert, MonthSummary } from '../lib/ledger';
import { KIND_LABELS, type Category, type IncomeSource, type LedgerEntry } from '../types';

interface DashboardViewProps {
  summary: MonthSummary;
  previousSummary: MonthSummary;
  upcomingEntries: LedgerEntry[];
  todayAlerts: InAppAlert[];
  categories: Category[];
  sources: IncomeSource[];
  onSelectEntry: (entry: LedgerEntry) => void;
  onNewEntry: () => void;
  onGoToTab: (tab: 'lancamentos' | 'fixos' | 'contas' | 'relatorios') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  previousSummary,
  upcomingEntries,
  todayAlerts,
  categories,
  sources,
  onSelectEntry,
  onNewEntry,
  onGoToTab,
}) => {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const srcMap = new Map(sources.map((s) => [s.id, s.name]));

  const deltaIncome = summary.totalIncome - previousSummary.totalIncome;
  const deltaExpense = summary.totalKnownExpense - previousSummary.totalKnownExpense;
  const deltaResult = summary.monthResultKnown - previousSummary.monthResultKnown;

  const flowChartData = [
    {
      name: 'Ganhos',
      valor: summary.totalIncome,
      fill: '#22C55E',
    },
    {
      name: 'Gastos',
      valor: summary.totalKnownExpense,
      fill: '#EF4444',
    },
    {
      name: 'Aportes',
      valor: summary.totalAporte,
      fill: '#FACC15',
    },
  ];

  const categoryChartData = summary.expensesByCategory
    .filter((c) => c.amount > 0)
    .slice(0, 6)
    .map((c) => ({
      name: c.name,
      valor: c.amount,
      fill: c.color,
    }));

  return (
    <div className="space-y-6">
      {/* Rule 12: Today alerts — completely silent when empty */}
      {todayAlerts.length > 0 && (
        <section className="space-y-2.5" aria-label="Alertas de hoje">
          {todayAlerts.map((alert) => (
            <div
              key={alert.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#17171C] border border-[#FACC15]/35 p-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <BellRing className="w-5 h-5 text-[#FACC15] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white">{alert.title}</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">{alert.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectEntry(alert.entry)}
                className="min-h-[40px] px-4 rounded-xl bg-[#FACC15] text-[#0A0A0C] text-xs font-semibold hover:bg-[#EAB308] transition-colors whitespace-nowrap shrink-0"
              >
                {alert.entry.isPendingValue ? 'Informar valor' : 'Ver detalhes'}
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Incomplete forecast banner (Rule 3) */}
      {summary.isForecastIncomplete && (
        <section className="rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-display font-bold text-[#FDE68A]">
                  Previsão incompleta · {summary.pendingCount}{' '}
                  {summary.pendingCount === 1 ? 'valor a informar' : 'valores a informar'}
                </h2>
                <p className="text-xs text-amber-200/80 mt-0.5">
                  Itens variáveis e faturas sem valor nunca entram como zero. Toque em um item abaixo para informar o total.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {summary.pendingItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectEntry(item)}
                className="min-h-[48px] flex items-center justify-between gap-2 rounded-xl bg-[#0C0C0F]/70 border border-[#F59E0B]/25 px-3.5 py-2.5 text-left hover:border-[#FACC15] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                  <p className="text-[11px] text-amber-200/75 tabular-nums">
                    {item.isInvoice ? `Vence ${formatDayMonthBR(item.date)}` : formatDayMonthBR(item.date)}
                    {item.hasEstimate ? ` · Est. ${formatBRL(item.estimatedAmount)}` : ' · A informar'}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#F59E0B] shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Primary KPI hero strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.08] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs text-zinc-400">
              {summary.isForecastIncomplete ? 'Previsão conhecida (incompleta)' : 'Previsão do mês'} ·{' '}
              {formatMonthLabel(summary.month)}
            </p>
            <p className="text-3xl sm:text-4xl font-mono font-semibold tabular-nums text-[#FACC15] tracking-tight">
              {formatBRL(summary.knownForecast)}
            </p>
            {summary.hasAnyEstimate && (
              <p className="text-xs text-amber-300/90 tabular-nums">
                Com estimativas informadas: {formatBRL(summary.estimatedForecast)} (estimada)
              </p>
            )}
          </div>

          <div className="flex items-end justify-between gap-4 pt-4 border-t border-white/[0.06]">
            <div>
              <p className="text-xs text-zinc-400">Saldo realizado</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-white mt-0.5">
                {formatBRL(summary.realizedBalance)}
              </p>
            </div>
            <button
              type="button"
              onClick={onNewEntry}
              className="min-h-[42px] px-4 rounded-xl bg-[#FACC15] text-[#0A0A0C] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#EAB308] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Lançamento
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Ganhos */}
          <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">Ganhos</span>
              <ArrowUpRight className="w-4 h-4 text-[#22C55E]" />
            </div>
            <div>
              <p className="text-2xl font-mono font-semibold tabular-nums text-[#4ADE80]">
                {formatBRL(summary.totalIncome)}
              </p>
              <div className="mt-2.5 space-y-1 text-[11px] text-zinc-400 tabular-nums">
                <div className="flex justify-between gap-2">
                  <span>Realizado</span>
                  <span className="text-zinc-200">{formatBRL(summary.realizedIncome)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Agendado</span>
                  <span className="text-zinc-200">{formatBRL(summary.scheduledIncome)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Gastos conhecidos */}
          <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">
                Gastos {summary.isForecastIncomplete ? 'conhecidos' : 'totais'}
              </span>
              <ArrowDownRight className="w-4 h-4 text-[#EF4444]" />
            </div>
            <div>
              <p className="text-2xl font-mono font-semibold tabular-nums text-[#F87171]">
                {formatBRL(summary.totalKnownExpense)}
              </p>
              <div className="mt-2.5 space-y-1 text-[11px] text-zinc-400 tabular-nums">
                <div className="flex justify-between gap-2">
                  <span>Realizado</span>
                  <span className="text-zinc-200">{formatBRL(summary.realizedExpense)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Agendado</span>
                  <span className="text-zinc-200">{formatBRL(summary.scheduledExpense)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Aportes fixos (separados dos gastos de consumo) */}
          <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">Aportes</span>
              <TrendingUp className="w-4 h-4 text-[#FACC15]" />
            </div>
            <div>
              <p className="text-2xl font-mono font-semibold tabular-nums text-[#FDE047]">
                {formatBRL(summary.totalAporte)}
              </p>
              <div className="mt-2.5 space-y-1 text-[11px] text-zinc-400 tabular-nums">
                <div className="flex justify-between gap-2">
                  <span>Realizado</span>
                  <span className="text-zinc-200">{formatBRL(summary.realizedAporte)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Agendado</span>
                  <span className="text-zinc-200">{formatBRL(summary.scheduledAporte)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison with previous month */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
          <h2 className="text-sm font-display font-bold text-white">
            Comparação com {formatMonthLabel(previousSummary.month)}
          </h2>
          <span className="text-xs text-zinc-500">
            Resultado conhecido do mês: <strong className="text-zinc-200 font-mono tabular-nums">{formatBRL(summary.monthResultKnown)}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs tabular-nums">
          <div className="flex items-center justify-between sm:block border-b sm:border-b-0 sm:border-r border-white/[0.06] pb-3 sm:pb-0 sm:pr-4">
            <span className="text-zinc-400">Variação de ganhos</span>
            <p className={`text-base font-mono font-semibold mt-0.5 ${deltaIncome >= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'}`}>
              {deltaIncome >= 0 ? '+' : ''}
              {formatBRL(deltaIncome)}
            </p>
          </div>
          <div className="flex items-center justify-between sm:block border-b sm:border-b-0 sm:border-r border-white/[0.06] pb-3 sm:pb-0 sm:pr-4">
            <span className="text-zinc-400">Variação de gastos</span>
            <p className={`text-base font-mono font-semibold mt-0.5 ${deltaExpense <= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'}`}>
              {deltaExpense >= 0 ? '+' : ''}
              {formatBRL(deltaExpense)}
            </p>
          </div>
          <div className="flex items-center justify-between sm:block">
            <span className="text-zinc-400">Variação do resultado</span>
            <p className={`text-base font-mono font-semibold mt-0.5 ${deltaResult >= 0 ? 'text-[#FACC15]' : 'text-[#F87171]'}`}>
              {deltaResult >= 0 ? '+' : ''}
              {formatBRL(deltaResult)}
            </p>
          </div>
        </div>
      </section>

      {/* Main grid: Upcoming entries + Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Próximos lançamentos */}
        <section className="lg:col-span-6 rounded-2xl bg-[#111114] border border-white/[0.08] p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-display font-bold text-white">Próximos lançamentos</h2>
            <button
              type="button"
              onClick={() => onGoToTab('lancamentos')}
              className="text-xs font-medium text-[#FACC15] hover:underline whitespace-nowrap"
            >
              Ver todos
            </button>
          </div>

          {upcomingEntries.length === 0 ? (
            <p className="text-sm text-zinc-500 py-8 text-center">Nenhum lançamento futuro agendado.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {upcomingEntries.map((entry) => {
                const isInc = entry.kind === 'ganho_fixo' || entry.kind === 'ganho_avulso';
                const isAporte = entry.kind === 'aporte_fixo';
                const sub = entry.categoryId
                  ? catMap.get(entry.categoryId)
                  : entry.sourceId
                  ? srcMap.get(entry.sourceId)
                  : KIND_LABELS[entry.kind];

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onSelectEntry(entry)}
                    className="w-full min-h-[56px] flex items-center justify-between gap-3 py-3 text-left hover:bg-white/[0.025] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{entry.title}</p>
                      <p className="text-xs text-zinc-400 truncate mt-0.5 tabular-nums">
                        {formatDateBR(entry.date)} · {sub || KIND_LABELS[entry.kind]}
                        {entry.isPendingValue ? ' · A informar' : ''}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {entry.isPendingValue ? (
                        <span className="text-xs font-semibold text-[#F59E0B]">
                          {entry.hasEstimate ? `Est. ${formatBRL(entry.estimatedAmount)}` : 'Informar valor'}
                        </span>
                      ) : (
                        <span
                          className={`text-sm font-mono font-semibold tabular-nums ${
                            isInc
                              ? 'text-[#4ADE80]'
                              : isAporte
                              ? 'text-[#FDE047]'
                              : 'text-[#F87171]'
                          }`}
                        >
                          {isInc ? '+ ' : '- '}
                          {formatBRL(entry.amount)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Chart: Ganhos vs Gastos vs Aportes */}
        <section className="lg:col-span-6 rounded-2xl bg-[#111114] border border-white/[0.08] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-display font-bold text-white">Fluxo do mês</h2>
            <span className="text-xs text-zinc-500">
              {summary.isForecastIncomplete ? 'Valores conhecidos' : 'Consolidado'}
            </span>
          </div>

          <div className="h-[240px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={flowChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" stroke="#A1A1AA" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#71717A"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `R$${(v / 1000).toFixed(v >= 1000 ? 1 : 0)}k`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#17171C',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F4F4F5',
                  }}
                  formatter={(value) => [formatBRL(Number(value)), 'Valor']}
                />
                <Bar dataKey="valor" radius={[8, 8, 0, 0]} maxBarSize={64}>
                  {flowChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom breakdown: Ganhos por fonte & Gastos por categoria */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.08] p-5">
          <h2 className="text-sm font-display font-bold text-white mb-4">Ganhos por fonte</h2>
          {summary.earningsBySource.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6">Sem ganhos registrados neste mês.</p>
          ) : (
            <div className="space-y-3.5">
              {summary.earningsBySource.map((s) => (
                <div key={s.sourceId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-zinc-200 font-medium truncate">{s.name}</span>
                    <span className="font-mono tabular-nums text-[#4ADE80] shrink-0">
                      {formatBRL(s.amount)} · {formatPercent(s.percentOfIncome, 0)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#22C55E]"
                      style={{ width: `${Math.min(100, s.percentOfIncome)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-display font-bold text-white">Gastos por categoria</h2>
            <button
              type="button"
              onClick={() => onGoToTab('contas')}
              className="text-xs font-medium text-[#FACC15] hover:underline whitespace-nowrap"
            >
              Definir tetos
            </button>
          </div>

          {summary.expensesByCategory.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6">Sem gastos registrados neste mês.</p>
          ) : (
            <>
              <div className="space-y-3.5">
                {summary.expensesByCategory.map((c) => {
                  const pctBar = c.cap > 0 ? Math.min(100, (c.amount / c.cap) * 100) : Math.min(100, c.percentOfExpenses);
                  const overCap = c.cap > 0 && c.amount > c.cap;
                  return (
                    <div key={c.categoryId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-zinc-200 font-medium truncate">
                          {c.name}
                          {c.pendingCount > 0 && (
                            <span className="text-[#F59E0B] ml-1.5">
                              ({c.pendingCount} pendente{c.pendingCount > 1 ? 's' : ''})
                            </span>
                          )}
                        </span>
                        <span className={`font-mono tabular-nums shrink-0 ${overCap ? 'text-[#F87171]' : 'text-zinc-300'}`}>
                          {formatBRL(c.amount)}
                          {c.cap > 0 && c.percentOfCap !== null
                            ? ` / ${formatBRL(c.cap)} (${formatPercent(c.percentOfCap, 0)})`
                            : ` · ${formatPercent(c.percentOfExpenses, 0)}`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pctBar}%`,
                            backgroundColor: overCap ? '#EF4444' : c.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {categoryChartData.length > 0 && (
                <div className="h-[180px] w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryChartData}
                      layout="vertical"
                      margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                    >
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={100}
                        stroke="#A1A1AA"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                        contentStyle={{
                          backgroundColor: '#17171C',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#F4F4F5',
                        }}
                        formatter={(value) => [formatBRL(Number(value)), 'Gasto']}
                      />
                      <Bar dataKey="valor" radius={[0, 6, 6, 0]} barSize={14}>
                        {categoryChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
