import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMonthLabel, formatMonthShortOnly } from '../lib/dates';
import { exportMonthCSV, exportMonthExcel, generateMonthPDF } from '../lib/exports';
import { formatBRL } from '../lib/format';
import { computeAnnualSummary, type AccountBalanceInfo, type CardMetrics, type MonthSummary } from '../lib/ledger';
import { LiquidGlassCapsule } from '../components/LiquidGlassCapsule';
import type { Account, AppDataSnapshot, Category, IncomeSource } from '../types';

interface ReportsViewProps {
  data: AppDataSnapshot;
  selectedMonth: string;
  today: string;
  summary: MonthSummary;
  previousSummary: MonthSummary;
  accountBalances: AccountBalanceInfo[];
  cardMetrics: CardMetrics[];
  accounts: Account[];
  categories: Category[];
  sources: IncomeSource[];
  onSelectMonth: (ym: string) => void;
  onToast: (msg: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  data,
  selectedMonth,
  today,
  summary,
  previousSummary,
  accountBalances,
  cardMetrics,
  accounts,
  categories,
  sources,
  onSelectMonth,
  onToast,
}) => {
  const initialYear = Number(selectedMonth.slice(0, 4)) || 2027;
  const [year, setYear] = useState(initialYear);
  const [reportView, setReportView] = useState<'tudo' | 'exportacoes' | 'anual'>('tudo');

  const annualRows = useMemo(() => computeAnnualSummary(data, year, today), [data, year, today]);

  const annualTotals = useMemo(
    () =>
      annualRows.reduce(
        (acc, r) => ({
          income: acc.income + r.income,
          expense: acc.expense + r.expenseKnown,
          aporte: acc.aporte + r.aporte,
          result: acc.result + r.resultKnown,
          pending: acc.pending + r.pendingCount,
        }),
        { income: 0, expense: 0, aporte: 0, result: 0, pending: 0 }
      ),
    [annualRows]
  );

  const chartData = annualRows.map((r) => ({
    mes: formatMonthShortOnly(r.monthIndex),
    Ganhos: r.income,
    Gastos: r.expenseKnown,
    Aportes: r.aporte,
  }));

  const handlePDF = () => {
    generateMonthPDF(
      summary,
      previousSummary,
      accountBalances,
      cardMetrics,
      categories,
      sources,
      accounts
    );
    onToast(`PDF de ${formatMonthLabel(summary.month)} gerado.`);
  };

  const handleCSV = () => {
    exportMonthCSV(summary, accounts, categories, sources);
    onToast(`CSV de ${formatMonthLabel(summary.month)} exportado.`);
  };

  const handleExcel = () => {
    exportMonthExcel(summary, annualRows, year, accounts, categories, sources);
    onToast(`Planilha Excel de ${formatMonthLabel(summary.month)} exportada.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold text-white">Relatórios e exportações</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Mês selecionado: {formatMonthLabel(summary.month)}
          </p>
        </div>

        <LiquidGlassCapsule
          size="sm"
          tone="gold"
          ariaLabel="Visualização de relatórios"
          value={reportView}
          onChange={(id) => setReportView(id as 'tudo' | 'exportacoes' | 'anual')}
          items={[
            { id: 'tudo', label: 'Visão completa' },
            { id: 'exportacoes', label: 'Exportações' },
            { id: 'anual', label: 'Anual' },
          ]}
        />
      </div>

      {/* Incomplete notice */}
      {summary.isForecastIncomplete && (
        <div className="rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="text-xs text-amber-100/90 leading-relaxed">
            <strong className="text-[#FDE68A]">Aviso de previsão incompleta:</strong>{' '}
            {formatMonthLabel(summary.month)} possui <strong>{summary.pendingCount}</strong>{' '}
            {summary.pendingCount === 1 ? 'valor a informar' : 'valores a informar'}. O PDF, CSV e Excel destacam essa pendência automaticamente.
          </div>
        </div>
      )}

      <div key={`${reportView}-${year}`} className="liquid-fade-in space-y-6">
      {/* Export cards */}
      {(reportView === 'tudo' || reportView === 'exportacoes') && (
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={handlePDF}
          className="liquid-glass-cta rounded-2xl p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
        >
          <FileText className="w-6 h-6" />
          <div>
            <p className="text-sm font-display font-bold">Gerar relatório do mês em PDF</p>
            <p className="text-xs text-[#0A0A0C]/75 mt-1">
              Resumo, fontes, categorias, fixos, avulsos, aportes, cartões e tabela cronológica completa.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleExcel}
          className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 text-left hover:border-[#FACC15]/45 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
        >
          <FileSpreadsheet className="w-6 h-6 text-[#4ADE80]" />
          <div>
            <p className="text-sm font-display font-bold text-white">Exportar Excel (.xlsx)</p>
            <p className="text-xs text-zinc-400 mt-1">
              Pasta com 3 abas: Resumo do mês, Lançamentos e Visão anual de {year}.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleCSV}
          className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 text-left hover:border-[#FACC15]/45 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
        >
          <FileDown className="w-6 h-6 text-[#FACC15]" />
          <div>
            <p className="text-sm font-display font-bold text-white">Exportar CSV</p>
            <p className="text-xs text-zinc-400 mt-1">
              Compatível com Excel em português (UTF-8 com separador ponto e vírgula).
            </p>
          </div>
        </button>
      </section>
      )}

      {/* Annual chart */}
      {(reportView === 'tudo' || reportView === 'anual') && (
      <>
      <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-display font-bold text-white">Visão anual mês a mês · {year}</h2>
            <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
              Ganhos: {formatBRL(annualTotals.income)} · Gastos conhecidos: {formatBRL(annualTotals.expense)} · Aportes: {formatBRL(annualTotals.aporte)}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              aria-label="Ano anterior"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-white/[0.08] text-zinc-300 hover:text-white hover:bg-white/[0.06]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-mono font-semibold text-white tabular-nums">{year}</span>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              aria-label="Próximo ano"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-white/[0.08] text-zinc-300 hover:text-white hover:bg-white/[0.06]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="mes" stroke="#A1A1AA" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis
                stroke="#71717A"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `R$${(v / 1000).toFixed(v >= 1000 ? 0 : 1)}k`}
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
                formatter={(value) => formatBRL(Number(value))}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="Ganhos" fill="#22C55E" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Gastos" fill="#EF4444" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Aportes" fill="#FACC15" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Annual table */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] text-zinc-400">
                <th className="py-3 px-4 font-medium">Mês</th>
                <th className="py-3 px-4 font-medium text-right">Ganhos</th>
                <th className="py-3 px-4 font-medium text-right">Gastos conhecidos</th>
                <th className="py-3 px-4 font-medium text-right">Aportes</th>
                <th className="py-3 px-4 font-medium text-right">Resultado</th>
                <th className="py-3 px-4 font-medium text-right">Saldo previsto</th>
                <th className="py-3 px-4 font-medium text-right">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs tabular-nums">
              {annualRows.map((row) => (
                <tr
                  key={row.month}
                  onClick={() => onSelectMonth(row.month)}
                  className={`cursor-pointer hover:bg-white/[0.03] transition-colors ${
                    row.month === selectedMonth ? 'bg-[#FACC15]/[0.06]' : ''
                  }`}
                >
                  <td className="py-3 px-4 font-medium text-white">
                    {formatMonthLabel(row.month)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[#4ADE80]">
                    {formatBRL(row.income)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[#F87171]">
                    {formatBRL(row.expenseKnown)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[#FDE047]">
                    {formatBRL(row.aporte)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono font-semibold ${
                      row.resultKnown >= 0 ? 'text-white' : 'text-[#F87171]'
                    }`}
                  >
                    {formatBRL(row.resultKnown)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[#FACC15]">
                    {formatBRL(row.endingBalanceKnown)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {row.isIncomplete ? (
                      <span className="text-[#F59E0B] font-medium">
                        Incompleta ({row.pendingCount})
                      </span>
                    ) : (
                      <span className="text-zinc-400">Completa</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </>
      )}
      </div>
    </div>
  );
};
