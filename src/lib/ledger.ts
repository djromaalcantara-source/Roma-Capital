import {
  buildClampedDate,
  compareDates,
  computeInvoiceClosingDate,
  computeNextCardDates,
  listMonthsBetween,
  monthCompact,
  nextMonth,
  prevMonth,
} from './dates';
import { roundCents } from './format';
import { buildCardInvoiceOccurrenceId, buildRecurringOccurrenceId } from './seed';
import type {
  Account,
  AppDataSnapshot,
  Category,
  CreditCard,
  IncomeSource,
  LedgerEntry,
  RecurringRule,
  TransactionRecord,
} from '../types';

export function isIncomeKind(kind: string): boolean {
  return kind === 'ganho_fixo' || kind === 'ganho_avulso';
}

export function isExpenseKind(kind: string): boolean {
  return (
    kind === 'gasto_fixo_conhecido' ||
    kind === 'gasto_fixo_variavel' ||
    kind === 'gasto_avulso' ||
    kind === 'fatura_cartao'
  );
}

export function isAporteKind(kind: string): boolean {
  return kind === 'aporte_fixo';
}

export function isVariableKind(kind: string): boolean {
  return kind === 'gasto_fixo_variavel' || kind === 'fatura_cartao';
}

function isRecurringActiveInMonth(rule: RecurringRule, ym: string): boolean {
  if (ym < rule.startMonth) return false;
  if (rule.endMonth && ym > rule.endMonth) return false;
  if (rule.paused && rule.pausedFromMonth && ym >= rule.pausedFromMonth) return false;
  return true;
}

function buildEntryFromRecord(rec: TransactionRecord, today: string, isOverride: boolean): LedgerEntry {
  const pending = isVariableKind(rec.kind) && !rec.hasAmount;
  return {
    id: rec.id,
    kind: rec.kind,
    title: rec.title,
    date: rec.date,
    dueMonth: rec.dueMonth,
    hasAmount: rec.hasAmount,
    amount: rec.hasAmount ? roundCents(rec.amount) : 0,
    hasEstimate: rec.hasEstimate,
    estimatedAmount: rec.hasEstimate ? roundCents(rec.estimatedAmount) : 0,
    categoryId: rec.categoryId,
    sourceId: rec.sourceId,
    accountId: rec.accountId,
    toAccountId: rec.toAccountId,
    cardId: rec.cardId,
    recurringId: rec.recurringId,
    occurrenceKey: rec.occurrenceKey,
    closingDate: rec.closingDate,
    notes: rec.notes,
    isManual: rec.isManual,
    isVirtual: false,
    isPersistedOverride: isOverride,
    status: rec.date <= today ? 'realizado' : 'agendado',
    isPendingValue: pending,
    isInvoice: rec.kind === 'fatura_cartao',
  };
}

/**
 * Generates the exact, deduplicated list of LedgerEntry items for a single calendar month (YYYY-MM).
 * Virtual occurrences use deterministic IDs so informing/editing a value updates the same doc without duplication.
 */
export function buildMonthEntries(
  data: AppDataSnapshot,
  ym: string,
  today: string
): LedgerEntry[] {
  const txById = new Map<string, TransactionRecord>();
  for (const tx of data.transactions) {
    txById.set(tx.id, tx);
  }

  const cardById = new Map<string, CreditCard>();
  for (const card of data.cards) {
    cardById.set(card.id, card);
  }

  const consumedTxIds = new Set<string>();
  const entries: LedgerEntry[] = [];

  for (const rule of data.recurrings) {
    if (!isRecurringActiveInMonth(rule, ym)) continue;

    if (rule.kind === 'fatura_cartao') {
      const card = cardById.get(rule.cardId);
      if (card && !card.active && card.deactivatedFromMonth && ym >= card.deactivatedFromMonth) {
        continue;
      }

      const occId = buildCardInvoiceOccurrenceId(rule.cardId, ym);
      const override = txById.get(occId);
      consumedTxIds.add(occId);

      if (override) {
        if (!override.deleted) {
          entries.push(buildEntryFromRecord(override, today, true));
        }
        continue;
      }

      const dueDay = card ? card.dueDay : rule.daysOfMonth[0] ?? 1;
      const closingDay = card ? card.closingDay : dueDay;
      const dueDate = buildClampedDate(ym, dueDay);
      const closingDate = computeInvoiceClosingDate(ym, closingDay, dueDay);
      const title = card ? `Fatura ${card.name}` : rule.title;

      entries.push({
        id: occId,
        kind: 'fatura_cartao',
        title,
        date: dueDate,
        dueMonth: ym,
        hasAmount: false,
        amount: 0,
        hasEstimate: rule.hasEstimate,
        estimatedAmount: rule.hasEstimate ? roundCents(rule.estimatedAmount) : 0,
        categoryId: rule.categoryId || 'cat_cartoes',
        sourceId: '',
        accountId: card?.accountId || rule.accountId,
        toAccountId: '',
        cardId: rule.cardId,
        recurringId: rule.id,
        occurrenceKey: `${ym}_0`,
        closingDate,
        notes: rule.notes,
        isManual: false,
        isVirtual: true,
        isPersistedOverride: false,
        status: dueDate <= today ? 'realizado' : 'agendado',
        isPendingValue: true,
        isInvoice: true,
      });
      continue;
    }

    // Non-card recurring rule: expand daysOfMonth, guarding against duplicate clamped dates inside a short month
    const usedDatesForRule = new Set<string>();
    rule.daysOfMonth.forEach((rawDay, slot) => {
      const occDate = buildClampedDate(ym, rawDay);
      if (usedDatesForRule.has(occDate)) return;
      usedDatesForRule.add(occDate);

      const occId = buildRecurringOccurrenceId(rule.id, ym, slot);
      const override = txById.get(occId);
      consumedTxIds.add(occId);

      if (override) {
        if (!override.deleted) {
          entries.push(buildEntryFromRecord(override, today, true));
        }
        return;
      }

      const pending = rule.kind === 'gasto_fixo_variavel' && !rule.hasAmount;
      entries.push({
        id: occId,
        kind: rule.kind,
        title: rule.title,
        date: occDate,
        dueMonth: ym,
        hasAmount: rule.hasAmount,
        amount: rule.hasAmount ? roundCents(rule.amount) : 0,
        hasEstimate: rule.hasEstimate,
        estimatedAmount: rule.hasEstimate ? roundCents(rule.estimatedAmount) : 0,
        categoryId: rule.categoryId,
        sourceId: rule.sourceId,
        accountId: rule.accountId,
        toAccountId: '',
        cardId: '',
        recurringId: rule.id,
        occurrenceKey: `${ym}_${slot}`,
        closingDate: '',
        notes: rule.notes,
        isManual: false,
        isVirtual: true,
        isPersistedOverride: false,
        status: occDate <= today ? 'realizado' : 'agendado',
        isPendingValue: pending,
        isInvoice: false,
      });
    });
  }

  // Append persisted manual entries, transfers, or historical overrides belonging to this month
  for (const tx of data.transactions) {
    if (consumedTxIds.has(tx.id) || tx.deleted) continue;
    const belongsByDueMonth = tx.dueMonth === ym;
    const belongsByDate = tx.kind !== 'fatura_cartao' && tx.date.slice(0, 7) === ym;
    if (belongsByDueMonth || belongsByDate) {
      entries.push(buildEntryFromRecord(tx, today, !tx.isManual));
    }
  }

  // Also ensure any active card without a recurring rule (defensive safeguard) never loses visibility
  const activeRuleCardIds = new Set(
    data.recurrings.filter((r) => r.kind === 'fatura_cartao').map((r) => r.cardId)
  );
  for (const card of data.cards) {
    if (!card.active || activeRuleCardIds.has(card.id)) continue;
    const startMonth = data.profile?.startMonth || '2027-01';
    if (ym < startMonth) continue;
    const occId = buildCardInvoiceOccurrenceId(card.id, ym);
    if (consumedTxIds.has(occId) || txById.has(occId)) continue;
    const dueDate = buildClampedDate(ym, card.dueDay);
    const closingDate = computeInvoiceClosingDate(ym, card.closingDay, card.dueDay);
    entries.push({
      id: occId,
      kind: 'fatura_cartao',
      title: `Fatura ${card.name}`,
      date: dueDate,
      dueMonth: ym,
      hasAmount: false,
      amount: 0,
      hasEstimate: false,
      estimatedAmount: 0,
      categoryId: 'cat_cartoes',
      sourceId: '',
      accountId: card.accountId,
      toAccountId: '',
      cardId: card.id,
      recurringId: '',
      occurrenceKey: `${ym}_0`,
      closingDate,
      notes: '',
      isManual: false,
      isVirtual: true,
      isPersistedOverride: false,
      status: dueDate <= today ? 'realizado' : 'agendado',
      isPendingValue: true,
      isInvoice: true,
    });
  }

  entries.sort((a, b) => {
    const dc = compareDates(a.date, b.date);
    if (dc !== 0) return dc;
    return a.title.localeCompare(b.title, 'pt-BR');
  });

  return entries;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  amount: number;
  cap: number;
  percentOfExpenses: number;
  percentOfCap: number | null;
  pendingCount: number;
}

export interface SourceBreakdownItem {
  sourceId: string;
  name: string;
  amount: number;
  percentOfIncome: number;
}

export interface MonthSummary {
  month: string;
  entries: LedgerEntry[];
  startingBalance: number;
  realizedBalance: number;
  realizedIncome: number;
  scheduledIncome: number;
  totalIncome: number;
  realizedExpense: number;
  scheduledExpense: number;
  totalKnownExpense: number;
  realizedFixedExpense: number;
  scheduledFixedExpense: number;
  totalKnownFixedExpense: number;
  totalVariableKnownExpense: number;
  totalRandomExpense: number;
  realizedAporte: number;
  scheduledAporte: number;
  totalAporte: number;
  transfersTotal: number;
  pendingItems: LedgerEntry[];
  pendingCount: number;
  isForecastIncomplete: boolean;
  estimatedPendingTotal: number;
  hasAnyEstimate: boolean;
  knownForecast: number; // Saldo inicial + ganhos - gastos conhecidos - aportes
  estimatedForecast: number; // Previsão conhecida - estimativas informadas
  monthResultKnown: number; // ganhos - gastos conhecidos - aportes
  monthResultEstimated: number;
  earningsBySource: SourceBreakdownItem[];
  expensesByCategory: CategoryBreakdownItem[];
}

export function computeInitialAccountsTotal(accounts: Account[]): number {
  return roundCents(accounts.filter((a) => a.active).reduce((acc, a) => acc + a.initialBalance, 0));
}

/**
 * Computes realized cash delta across all months strictly before `beforeYm` (from earliest relevant month).
 */
function computeCarryBalance(data: AppDataSnapshot, beforeYm: string, today: string): number {
  let balance = computeInitialAccountsTotal(data.accounts);
  const startMonth = data.profile?.startMonth || '2027-01';
  let earliest = startMonth;
  for (const tx of data.transactions) {
    if (!tx.deleted && tx.date.slice(0, 7) < earliest) {
      earliest = tx.date.slice(0, 7);
    }
  }
  const endYm = prevMonth(beforeYm);
  if (earliest > endYm) return balance;

  const months = listMonthsBetween(earliest, endYm);
  for (const m of months) {
    const entries = buildMonthEntries(data, m, today);
    for (const e of entries) {
      if (e.status !== 'realizado' || !e.hasAmount) continue;
      if (isIncomeKind(e.kind)) balance += e.amount;
      else if (isExpenseKind(e.kind) || isAporteKind(e.kind)) balance -= e.amount;
    }
  }
  return roundCents(balance);
}

export function computeMonthSummary(
  data: AppDataSnapshot,
  ym: string,
  today: string
): MonthSummary {
  const entries = buildMonthEntries(data, ym, today);
  const startingBalance = computeCarryBalance(data, ym, today);

  let realizedIncome = 0;
  let scheduledIncome = 0;
  let realizedExpense = 0;
  let scheduledExpense = 0;
  let realizedFixedExpense = 0;
  let scheduledFixedExpense = 0;
  let totalVariableKnownExpense = 0;
  let totalRandomExpense = 0;
  let realizedAporte = 0;
  let scheduledAporte = 0;
  let transfersTotal = 0;
  let estimatedPendingTotal = 0;
  let hasAnyEstimate = false;

  const pendingItems: LedgerEntry[] = [];
  const sourceTotals = new Map<string, number>();
  const categoryTotals = new Map<string, number>();
  const categoryPendingCounts = new Map<string, number>();

  for (const e of entries) {
    if (e.kind === 'transferencia') {
      if (e.hasAmount) transfersTotal += e.amount;
      continue;
    }

    if (e.isPendingValue) {
      pendingItems.push(e);
      if (e.hasEstimate) {
        estimatedPendingTotal += e.estimatedAmount;
        hasAnyEstimate = true;
      }
      const cKey = e.categoryId || (e.isInvoice ? 'cat_cartoes' : 'cat_outros');
      categoryPendingCounts.set(cKey, (categoryPendingCounts.get(cKey) ?? 0) + 1);
      continue;
    }

    if (!e.hasAmount) continue;

    if (isIncomeKind(e.kind)) {
      if (e.status === 'realizado') realizedIncome += e.amount;
      else scheduledIncome += e.amount;
      const sKey = e.sourceId || 'src_outros';
      sourceTotals.set(sKey, (sourceTotals.get(sKey) ?? 0) + e.amount);
    } else if (isAporteKind(e.kind)) {
      if (e.status === 'realizado') realizedAporte += e.amount;
      else scheduledAporte += e.amount;
    } else if (isExpenseKind(e.kind)) {
      if (e.status === 'realizado') realizedExpense += e.amount;
      else scheduledExpense += e.amount;

      if (e.kind === 'gasto_fixo_conhecido') {
        if (e.status === 'realizado') realizedFixedExpense += e.amount;
        else scheduledFixedExpense += e.amount;
      } else if (e.kind === 'gasto_fixo_variavel' || e.kind === 'fatura_cartao') {
        totalVariableKnownExpense += e.amount;
      } else if (e.kind === 'gasto_avulso') {
        totalRandomExpense += e.amount;
      }

      const cKey = e.categoryId || (e.isInvoice ? 'cat_cartoes' : 'cat_outros');
      categoryTotals.set(cKey, (categoryTotals.get(cKey) ?? 0) + e.amount);
    }
  }

  const totalIncome = roundCents(realizedIncome + scheduledIncome);
  const totalKnownExpense = roundCents(realizedExpense + scheduledExpense);
  const totalAporte = roundCents(realizedAporte + scheduledAporte);
  const realizedBalance = roundCents(startingBalance + realizedIncome - realizedExpense - realizedAporte);
  const monthResultKnown = roundCents(totalIncome - totalKnownExpense - totalAporte);
  const knownForecast = roundCents(startingBalance + monthResultKnown);
  const estimatedPending = roundCents(estimatedPendingTotal);
  const monthResultEstimated = roundCents(monthResultKnown - estimatedPending);
  const estimatedForecast = roundCents(knownForecast - estimatedPending);

  const sourceMap = new Map<string, IncomeSource>(data.sources.map((s) => [s.id, s]));
  const earningsBySource: SourceBreakdownItem[] = Array.from(sourceTotals.entries())
    .map(([sourceId, amount]) => ({
      sourceId,
      name: sourceMap.get(sourceId)?.name || 'Outros',
      amount: roundCents(amount),
      percentOfIncome: totalIncome > 0 ? (amount / totalIncome) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const categoryMap = new Map<string, Category>(data.categories.map((c) => [c.id, c]));
  const catIds = new Set<string>([...categoryTotals.keys(), ...categoryPendingCounts.keys()]);
  const expensesByCategory: CategoryBreakdownItem[] = Array.from(catIds)
    .map((categoryId) => {
      const cat = categoryMap.get(categoryId);
      const amount = roundCents(categoryTotals.get(categoryId) ?? 0);
      const cap = cat?.monthlyCap ?? 0;
      return {
        categoryId,
        name: cat?.name || 'Outros',
        color: cat?.color || '#F59E0B',
        amount,
        cap,
        percentOfExpenses: totalKnownExpense > 0 ? (amount / totalKnownExpense) * 100 : 0,
        percentOfCap: cap > 0 ? (amount / cap) * 100 : null,
        pendingCount: categoryPendingCounts.get(categoryId) ?? 0,
      };
    })
    .sort((a, b) => b.amount - a.amount || b.pendingCount - a.pendingCount);

  return {
    month: ym,
    entries,
    startingBalance,
    realizedBalance,
    realizedIncome: roundCents(realizedIncome),
    scheduledIncome: roundCents(scheduledIncome),
    totalIncome,
    realizedExpense: roundCents(realizedExpense),
    scheduledExpense: roundCents(scheduledExpense),
    totalKnownExpense,
    realizedFixedExpense: roundCents(realizedFixedExpense),
    scheduledFixedExpense: roundCents(scheduledFixedExpense),
    totalKnownFixedExpense: roundCents(realizedFixedExpense + scheduledFixedExpense),
    totalVariableKnownExpense: roundCents(totalVariableKnownExpense),
    totalRandomExpense: roundCents(totalRandomExpense),
    realizedAporte: roundCents(realizedAporte),
    scheduledAporte: roundCents(scheduledAporte),
    totalAporte,
    transfersTotal: roundCents(transfersTotal),
    pendingItems,
    pendingCount: pendingItems.length,
    isForecastIncomplete: pendingItems.length > 0,
    estimatedPendingTotal: estimatedPending,
    hasAnyEstimate,
    knownForecast,
    estimatedForecast,
    monthResultKnown,
    monthResultEstimated,
    earningsBySource,
    expensesByCategory,
  };
}

export interface AccountBalanceInfo {
  account: Account;
  realizedBalance: number;
  projectedBalance: number;
}

export function computeAccountBalances(
  data: AppDataSnapshot,
  upToMonth: string,
  today: string
): AccountBalanceInfo[] {
  const startMonth = data.profile?.startMonth || '2027-01';
  let earliest = startMonth;
  for (const tx of data.transactions) {
    if (!tx.deleted && tx.date.slice(0, 7) < earliest) {
      earliest = tx.date.slice(0, 7);
    }
  }
  const endYm = upToMonth < today.slice(0, 7) ? today.slice(0, 7) : upToMonth;
  const months = earliest <= endYm ? listMonthsBetween(earliest, endYm) : [];

  const realizedMap = new Map<string, number>();
  const projectedMap = new Map<string, number>();

  for (const acc of data.accounts) {
    realizedMap.set(acc.id, acc.initialBalance);
    projectedMap.set(acc.id, acc.initialBalance);
  }

  for (const m of months) {
    const entries = buildMonthEntries(data, m, today);
    for (const e of entries) {
      if (!e.hasAmount || !e.accountId) continue;
      if (e.kind === 'transferencia') {
        if (e.status === 'realizado') {
          realizedMap.set(e.accountId, (realizedMap.get(e.accountId) ?? 0) - e.amount);
          if (e.toAccountId) {
            realizedMap.set(e.toAccountId, (realizedMap.get(e.toAccountId) ?? 0) + e.amount);
          }
        }
        if (m <= upToMonth) {
          projectedMap.set(e.accountId, (projectedMap.get(e.accountId) ?? 0) - e.amount);
          if (e.toAccountId) {
            projectedMap.set(e.toAccountId, (projectedMap.get(e.toAccountId) ?? 0) + e.amount);
          }
        }
        continue;
      }

      const delta = isIncomeKind(e.kind) ? e.amount : -e.amount;
      if (e.status === 'realizado') {
        realizedMap.set(e.accountId, (realizedMap.get(e.accountId) ?? 0) + delta);
      }
      if (m <= upToMonth) {
        projectedMap.set(e.accountId, (projectedMap.get(e.accountId) ?? 0) + delta);
      }
    }
  }

  return data.accounts.map((account) => ({
    account,
    realizedBalance: roundCents(realizedMap.get(account.id) ?? account.initialBalance),
    projectedBalance: roundCents(projectedMap.get(account.id) ?? account.initialBalance),
  }));
}

export interface CardMetrics {
  card: CreditCard;
  usedOpenAmount: number; // informed invoice value not yet due (date > today)
  availableLimit: number;
  usagePercent: number;
  nextDueDate: string;
  nextClosingDate: string;
  nextDueMonth: string;
  pendingInvoiceCount: number;
}

export function computeCardMetrics(
  data: AppDataSnapshot,
  today: string
): CardMetrics[] {
  return data.cards.map((card) => {
    const nextDates = computeNextCardDates(today, card.closingDay, card.dueDay);

    // Sum all informed invoice occurrences that have NOT yet come due (date > today)
    let usedOpenAmount = 0;
    for (const tx of data.transactions) {
      if (
        !tx.deleted &&
        tx.kind === 'fatura_cartao' &&
        tx.cardId === card.id &&
        tx.hasAmount &&
        tx.date > today
      ) {
        usedOpenAmount += tx.amount;
      }
    }

    // Count pending invoice occurrences across next 2 cycles from startMonth/today
    const startMonth = data.profile?.startMonth || '2027-01';
    const checkFrom = today.slice(0, 7) < startMonth ? startMonth : today.slice(0, 7);
    let pendingInvoiceCount = 0;
    if (card.active) {
      const mEntries = buildMonthEntries(data, checkFrom, today);
      for (const e of mEntries) {
        if (e.cardId === card.id && e.isPendingValue) pendingInvoiceCount += 1;
      }
    }

    const used = roundCents(usedOpenAmount);
    const available = roundCents(Math.max(0, card.limit - used));
    const usagePercent = card.limit > 0 ? Math.min(100, (used / card.limit) * 100) : 0;

    return {
      card,
      usedOpenAmount: used,
      availableLimit: available,
      usagePercent,
      nextDueDate: nextDates.nextDueDate,
      nextClosingDate: nextDates.nextClosingDate,
      nextDueMonth: nextDates.dueMonth,
      pendingInvoiceCount,
    };
  });
}

export interface InAppAlert {
  id: string;
  kind: 'closing' | 'due_pending' | 'due_known';
  title: string;
  message: string;
  entry: LedgerEntry;
}

/**
 * Rule 12: Alerts strictly for today (America/Fortaleza).
 * - On closing day of each active card: ask for the total invoice value.
 * - On due date of each fixed/variable expense or invoice: remind to pay and ask for value if missing.
 * - Silent on days with nothing.
 */
export function computeTodayAlerts(data: AppDataSnapshot, today: string): InAppAlert[] {
  const currentYm = today.slice(0, 7);
  const nextYm = nextMonth(currentYm);
  const alerts: InAppAlert[] = [];
  const seen = new Set<string>();

  const candidateMonths = [currentYm, nextYm];
  for (const ym of candidateMonths) {
    const entries = buildMonthEntries(data, ym, today);
    for (const entry of entries) {
      // Closing day alert for credit card invoice
      if (entry.isInvoice && entry.closingDate === today && entry.isPendingValue) {
        const key = `closing_${entry.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          alerts.push({
            id: key,
            kind: 'closing',
            title: `${entry.title} fecha hoje`,
            message: 'Informe o valor total da fatura fechada para atualizar a previsão e o limite.',
            entry,
          });
        }
      }

      // Due date alert for fixed/variable expenses & invoices
      if (
        entry.date === today &&
        (entry.kind === 'gasto_fixo_conhecido' ||
          entry.kind === 'gasto_fixo_variavel' ||
          entry.kind === 'fatura_cartao')
      ) {
        const key = `due_${entry.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          if (entry.isPendingValue) {
            alerts.push({
              id: key,
              kind: 'due_pending',
              title: `${entry.title} vence hoje — valor pendente`,
              message: 'Lembre-se de pagar hoje e informar o valor para registrar no saldo.',
              entry,
            });
          } else {
            alerts.push({
              id: key,
              kind: 'due_known',
              title: `${entry.title} vence hoje`,
              message: 'Lembrete de vencimento na data de hoje.',
              entry,
            });
          }
        }
      }
    }
  }

  return alerts;
}

export interface AnnualMonthRow {
  month: string; // YYYY-MM
  monthIndex: number; // 1..12
  income: number;
  expenseKnown: number;
  aporte: number;
  resultKnown: number;
  pendingCount: number;
  isIncomplete: boolean;
  endingBalanceKnown: number;
}

export function computeAnnualSummary(
  data: AppDataSnapshot,
  year: number,
  today: string
): AnnualMonthRow[] {
  const rows: AnnualMonthRow[] = [];
  for (let m = 1; m <= 12; m += 1) {
    const ym = `${year}-${String(m).padStart(2, '0')}`;
    const summary = computeMonthSummary(data, ym, today);
    rows.push({
      month: ym,
      monthIndex: m,
      income: summary.totalIncome,
      expenseKnown: summary.totalKnownExpense,
      aporte: summary.totalAporte,
      resultKnown: summary.monthResultKnown,
      pendingCount: summary.pendingCount,
      isIncomplete: summary.isForecastIncomplete,
      endingBalanceKnown: summary.knownForecast,
    });
  }
  return rows;
}

export function buildUpcomingEntries(
  data: AppDataSnapshot,
  fromDate: string,
  today: string,
  limitCount = 8
): LedgerEntry[] {
  const ym = fromDate.slice(0, 7);
  const ym2 = nextMonth(ym);
  const combined = [
    ...buildMonthEntries(data, ym, today),
    ...buildMonthEntries(data, ym2, today),
  ].filter((e) => e.date >= fromDate);

  // Deduplicate by deterministic id just in case
  const map = new Map<string, LedgerEntry>();
  for (const e of combined) map.set(e.id, e);

  return Array.from(map.values())
    .sort((a, b) => compareDates(a.date, b.date) || a.title.localeCompare(b.title, 'pt-BR'))
    .slice(0, limitCount);
}

export { monthCompact };
