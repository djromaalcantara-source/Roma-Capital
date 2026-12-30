import React, { useMemo, useState } from 'react';
import { Filter, Plus, Search, X } from 'lucide-react';
import { formatDateBR, formatMonthLabel } from '../lib/dates';
import { formatBRL } from '../lib/format';
import { buildMonthEntries } from '../lib/ledger';
import { LiquidGlassCapsule, type LiquidCapsuleItem } from '../components/LiquidGlassCapsule';
import {
  KIND_LABELS,
  type Account,
  type AppDataSnapshot,
  type Category,
  type IncomeSource,
  type LedgerEntry,
  type TransactionKind,
} from '../types';

interface LedgerViewProps {
  data: AppDataSnapshot;
  selectedMonth: string;
  today: string;
  accounts: Account[];
  categories: Category[];
  sources: IncomeSource[];
  onSelectEntry: (entry: LedgerEntry) => void;
  onNewEntry: () => void;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  data,
  selectedMonth,
  today,
  accounts,
  categories,
  sources,
  onSelectEntry,
  onNewEntry,
}) => {
  const [searchText, setSearchText] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);

  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const srcMap = useMemo(() => new Map(sources.map((s) => [s.id, s.name])), [sources]);

  // If custom date range is provided, expand months across that range; otherwise use selectedMonth
  const baseEntries = useMemo(() => {
    if (dateFrom && dateTo && dateFrom <= dateTo) {
      const mStart = dateFrom.slice(0, 7);
      const mEnd = dateTo.slice(0, 7);
      const out: LedgerEntry[] = [];
      let ym = mStart;
      let guard = 0;
      while (ym <= mEnd && guard < 24) {
        out.push(...buildMonthEntries(data, ym, today));
        const [y, m] = ym.split('-').map(Number);
        const ny = m === 12 ? y + 1 : y;
        const nm = m === 12 ? 1 : m + 1;
        ym = `${ny}-${String(nm).padStart(2, '0')}`;
        guard += 1;
      }
      return out.filter((e) => e.date >= dateFrom && e.date <= dateTo);
    }
    return buildMonthEntries(data, selectedMonth, today);
  }, [data, selectedMonth, today, dateFrom, dateTo]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return baseEntries.filter((e) => {
      if (q) {
        const hay = `${e.title} ${e.notes} ${catMap.get(e.categoryId) || ''} ${srcMap.get(e.sourceId) || ''} ${accMap.get(e.accountId) || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (kindFilter !== 'all' && e.kind !== kindFilter) return false;
      if (categoryFilter !== 'all' && e.categoryId !== categoryFilter) return false;
      if (sourceFilter !== 'all' && e.sourceId !== sourceFilter) return false;
      if (accountFilter !== 'all' && e.accountId !== accountFilter && e.toAccountId !== accountFilter) return false;
      if (statusFilter === 'realizado' && (e.isPendingValue || e.status !== 'realizado')) return false;
      if (statusFilter === 'agendado' && (e.isPendingValue || e.status !== 'agendado')) return false;
      if (statusFilter === 'pendente' && !e.isPendingValue) return false;
      return true;
    });
  }, [baseEntries, searchText, kindFilter, categoryFilter, sourceFilter, accountFilter, statusFilter, catMap, srcMap, accMap]);

  const activeFiltersCount = [
    dateFrom || dateTo,
    kindFilter !== 'all',
    categoryFilter !== 'all',
    sourceFilter !== 'all',
    accountFilter !== 'all',
    statusFilter !== 'all',
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearchText('');
    setDateFrom('');
    setDateTo('');
    setKindFilter('all');
    setCategoryFilter('all');
    setSourceFilter('all');
    setAccountFilter('all');
    setStatusFilter('all');
  };

  const statusItems: LiquidCapsuleItem[] = [
    { id: 'all', label: 'Todas', tone: 'gold' },
    { id: 'realizado', label: 'Realizado', tone: 'income' },
    { id: 'agendado', label: 'Agendado', tone: 'neutral' },
    { id: 'pendente', label: 'A informar', tone: 'warning' },
  ];

  const categoryItems: LiquidCapsuleItem[] = useMemo(
    () => [
      { id: 'all', label: 'Todas categorias', tone: 'neutral' },
      ...categories.filter((c) => c.active).map((c) => ({ id: c.id, label: c.name, tone: 'gold' as const })),
    ],
    [categories]
  );

  const filterKey = `${selectedMonth}-${statusFilter}-${categoryFilter}-${kindFilter}-${sourceFilter}-${accountFilter}-${dateFrom}-${dateTo}`;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold text-white">Lançamentos</h1>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {dateFrom && dateTo
              ? `${formatDateBR(dateFrom)} até ${formatDateBR(dateTo)}`
              : formatMonthLabel(selectedMonth)}{' '}
            · {filtered.length} {filtered.length === 1 ? 'registro' : 'registros'}
          </p>
        </div>

        <button
          type="button"
          onClick={onNewEntry}
          className="liquid-glass-cta min-h-[44px] px-4 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo lançamento
        </button>
      </div>

      {/* Liquid Glass sliding capsule quick filters: Status & Categories */}
      <div className="space-y-2.5">
        <LiquidGlassCapsule
          items={statusItems}
          value={statusFilter}
          onChange={setStatusFilter}
          size="sm"
          scrollable
          ariaLabel="Filtrar por situação"
          className="w-full sm:w-auto sm:inline-flex"
        />

        {categories.length > 0 && (
          <LiquidGlassCapsule
            items={categoryItems}
            value={categoryFilter}
            onChange={setCategoryFilter}
            size="sm"
            scrollable
            ariaLabel="Filtrar por categoria"
            className="w-full"
          />
        )}
      </div>

      {/* Search & quick filter trigger */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar descrição, categoria, fonte ou conta..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full min-h-[44px] rounded-2xl bg-[#111114]/90 border border-white/[0.08] pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={`min-h-[44px] px-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
            showFilters || activeFiltersCount > 0
              ? 'liquid-glass-cta-soft'
              : 'liquid-glass-btn text-zinc-200'
          }`}
        >
          <Filter className="w-4 h-4" />
          Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
        </button>
      </div>

      {/* Expandable filters panel */}
      {showFilters && (
        <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-4 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Data inicial</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.08] px-3 text-xs font-mono text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Data final</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.08] px-3 text-xs font-mono text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Situação</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.08] px-3 text-xs text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="all">Todas</option>
                <option value="realizado">Realizado</option>
                <option value="agendado">Agendado</option>
                <option value="pendente">Valor a informar</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Tipo</label>
              <select
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.08] px-3 text-xs text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="all">Todos os tipos</option>
                {(Object.keys(KIND_LABELS) as TransactionKind[]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Categoria</label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.08] px-3 text-xs text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="all">Todas as categorias</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Fonte</label>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.08] px-3 text-xs text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="all">Todas as fontes</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Conta</label>
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#17171C] border border-white/[0.08] px-3 text-xs text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="all">Todas as contas</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 text-xs text-[#FACC15] hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              Limpar todos os filtros
            </button>
          )}
        </div>
      )}

      {/* Chronological Ledger List */}
      <div
        key={filterKey}
        className="liquid-fade-in rounded-2xl bg-[#111114] border border-white/[0.08] overflow-hidden"
      >
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-white">Nenhum lançamento encontrado</p>
            <p className="text-xs text-zinc-500">Ajuste os filtros ou registre um novo lançamento.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filtered.map((entry) => {
              const isInc = entry.kind === 'ganho_fixo' || entry.kind === 'ganho_avulso';
              const isAporte = entry.kind === 'aporte_fixo';
              const isTransfer = entry.kind === 'transferencia';
              const metaParts = [
                formatDateBR(entry.date),
                KIND_LABELS[entry.kind],
                entry.categoryId ? catMap.get(entry.categoryId) : entry.sourceId ? srcMap.get(entry.sourceId) : '',
                isTransfer
                  ? `${accMap.get(entry.accountId) || '-'} → ${accMap.get(entry.toAccountId) || '-'}`
                  : accMap.get(entry.accountId) || '',
                entry.isPendingValue
                  ? 'A informar'
                  : entry.status === 'realizado'
                  ? 'Realizado'
                  : 'Agendado',
              ].filter(Boolean);

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectEntry(entry)}
                  className="w-full min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{entry.title}</p>
                    <p className="text-xs text-zinc-400 mt-0.5 truncate tabular-nums">
                      {metaParts.join(' · ')}
                    </p>
                    {entry.isInvoice && entry.closingDate && (
                      <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                        Fechamento {formatDateBR(entry.closingDate)}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    {entry.isPendingValue ? (
                      <div>
                        <span className="text-xs font-semibold text-[#F59E0B] block">
                          Valor a informar
                        </span>
                        {entry.hasEstimate && (
                          <span className="text-[11px] text-amber-200/70 tabular-nums">
                            Est. {formatBRL(entry.estimatedAmount)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span
                        className={`text-sm font-mono font-semibold tabular-nums ${
                          isInc
                            ? 'text-[#4ADE80]'
                            : isAporte
                            ? 'text-[#FDE047]'
                            : isTransfer
                            ? 'text-zinc-300'
                            : 'text-[#F87171]'
                        }`}
                      >
                        {isInc ? '+ ' : isTransfer ? '' : '- '}
                        {formatBRL(entry.amount)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
