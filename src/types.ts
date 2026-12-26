export type AccountType = 'corrente' | 'poupanca' | 'carteira' | 'investimento' | 'outro';

export type RecurringKind =
  | 'ganho_fixo'
  | 'gasto_fixo_conhecido'
  | 'gasto_fixo_variavel'
  | 'aporte_fixo'
  | 'fatura_cartao';

export type TransactionKind =
  | RecurringKind
  | 'ganho_avulso'
  | 'gasto_avulso'
  | 'transferencia';

export type AppTab = 'inicio' | 'lancamentos' | 'fixos' | 'contas' | 'relatorios' | 'ajustes';

export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  monthPattern: /^\d{4}-(0[1-9]|1[0-2])$/,
  datePattern: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  nameMax: 80,
  titleMax: 120,
  goalTitleMax: 100,
  notesMax: 500,
  goalNotesMax: 400,
  colorMax: 30,
  amountMax: 999999999,
  maxDaysPerRecurring: 2,
} as const;

export const DEFAULT_START_MONTH = '2027-01';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  initialized: boolean;
  startMonth: string;
}

export interface Account {
  id: string;
  ownerId: string;
  name: string;
  type: AccountType;
  initialBalance: number;
  active: boolean;
}

export interface CreditCard {
  id: string;
  ownerId: string;
  name: string;
  limit: number;
  closingDay: number;
  dueDay: number;
  accountId: string;
  active: boolean;
  deactivatedFromMonth: string;
  color: string;
}

export interface IncomeSource {
  id: string;
  ownerId: string;
  name: string;
  active: boolean;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  monthlyCap: number; // 0 = sem teto
  color: string;
  active: boolean;
}

export interface Goal {
  id: string;
  ownerId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD or ''
  notes: string;
  active: boolean;
}

export interface RecurringRule {
  id: string;
  ownerId: string;
  kind: RecurringKind;
  title: string;
  hasAmount: boolean;
  amount: number; // 0 when hasAmount === false (never treated as zero value in UI/forecast)
  hasEstimate: boolean;
  estimatedAmount: number;
  daysOfMonth: number[]; // 1..2 integers in [1, 31]
  startMonth: string; // YYYY-MM
  endMonth: string; // YYYY-MM or ''
  paused: boolean;
  pausedFromMonth: string; // YYYY-MM or ''
  categoryId: string;
  sourceId: string;
  accountId: string;
  cardId: string;
  notes: string;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  kind: TransactionKind;
  title: string;
  date: string; // YYYY-MM-DD
  dueMonth: string; // YYYY-MM (for invoices, month of due date)
  hasAmount: boolean;
  amount: number;
  hasEstimate: boolean;
  estimatedAmount: number;
  categoryId: string;
  sourceId: string;
  accountId: string;
  toAccountId: string;
  cardId: string;
  recurringId: string;
  occurrenceKey: string; // `${YYYY-MM}_${slot}`
  closingDate: string; // YYYY-MM-DD or ''
  notes: string;
  deleted: boolean;
  isManual: boolean;
}

/** Unified occurrence rendered across dashboard, ledger, cards, reports and PDF. */
export interface LedgerEntry {
  id: string;
  kind: TransactionKind;
  title: string;
  date: string; // YYYY-MM-DD
  dueMonth: string; // YYYY-MM
  hasAmount: boolean;
  amount: number; // meaningful only when hasAmount === true
  hasEstimate: boolean;
  estimatedAmount: number; // meaningful only when hasEstimate === true
  categoryId: string;
  sourceId: string;
  accountId: string;
  toAccountId: string;
  cardId: string;
  recurringId: string;
  occurrenceKey: string;
  closingDate: string;
  notes: string;
  isManual: boolean;
  isVirtual: boolean;
  isPersistedOverride: boolean;
  status: 'realizado' | 'agendado';
  isPendingValue: boolean; // variable expense or invoice without informed amount
  isInvoice: boolean;
}

export interface AppDataSnapshot {
  profile: UserProfile | null;
  accounts: Account[];
  cards: CreditCard[];
  sources: IncomeSource[];
  categories: Category[];
  goals: Goal[];
  recurrings: RecurringRule[];
  transactions: TransactionRecord[];
}

export const KIND_LABELS: Record<TransactionKind, string> = {
  ganho_fixo: 'Ganho fixo',
  gasto_fixo_conhecido: 'Gasto fixo',
  gasto_fixo_variavel: 'Gasto variável',
  ganho_avulso: 'Ganho avulso',
  gasto_avulso: 'Gasto avulso',
  aporte_fixo: 'Aporte fixo',
  fatura_cartao: 'Fatura de cartão',
  transferencia: 'Transferência',
};

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  corrente: 'Conta corrente',
  poupanca: 'Poupança',
  carteira: 'Dinheiro / Carteira',
  investimento: 'Investimentos',
  outro: 'Outro',
};
