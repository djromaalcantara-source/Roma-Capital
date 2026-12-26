import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Home,
  List,
  Plus,
  Repeat,
  Settings,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { AccessDeniedGate } from './components/AccessDeniedGate';
import { AuthGate } from './components/AuthGate';
import { BrandLogo } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NewEntryModal } from './components/NewEntryModal';
import { OccurrenceModal } from './components/OccurrenceModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RecurringModal } from './components/RecurringModal';
import { checkUserAuthorized } from './lib/access';
import {
  formatMonthLabel,
  getCurrentMonthFortaleza,
  getTodayFortaleza,
  nextMonth,
  prevMonth,
} from './lib/dates';
import { auth, db, handleFirestoreError, OperationType, testConnection } from './lib/firebase';
import {
  buildUpcomingEntries,
  computeAccountBalances,
  computeCardMetrics,
  computeMonthSummary,
  computeTodayAlerts,
} from './lib/ledger';
import { ensureUserInitialized } from './lib/store';
import { AccountsView } from './views/AccountsView';
import { DashboardView } from './views/DashboardView';
import { LedgerView } from './views/LedgerView';
import { RecurringView } from './views/RecurringView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';
import {
  DEFAULT_START_MONTH,
  type Account,
  type AppDataSnapshot,
  type AppTab,
  type Category,
  type CreditCard,
  type Goal,
  type IncomeSource,
  type LedgerEntry,
  type RecurringRule,
  type TransactionRecord,
  type UserProfile,
} from './types';

function RomaCapitalShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [initializingSeed, setInitializingSeed] = useState(false);

  const today = useMemo(() => getTodayFortaleza(), []);
  const defaultMonth = useMemo(() => {
    const cur = getCurrentMonthFortaleza();
    return cur < DEFAULT_START_MONTH ? DEFAULT_START_MONTH : cur;
  }, []);

  const [tab, setTab] = useState<AppTab>('inicio');
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [toast, setToast] = useState<string | null>(null);

  // Firestore real-time state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [sources, setSources] = useState<IncomeSource[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [recurrings, setRecurrings] = useState<RecurringRule[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);

  // Modal states
  const [selectedEntry, setSelectedEntry] = useState<LedgerEntry | null>(null);
  const [newEntryOpen, setNewEntryOpen] = useState(false);
  const [recurringModal, setRecurringModal] = useState<{
    open: boolean;
    rule: RecurringRule | null;
    effectiveMonth: string;
  }>({ open: false, rule: null, effectiveMonth: defaultMonth });

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Boot connectivity check + Auth subscription
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setInitializingSeed(true);
        try {
          const allowed = await checkUserAuthorized(nextUser);
          setIsAuthorized(allowed);
          if (allowed) {
            await ensureUserInitialized(nextUser);
          } else {
            setProfile(null);
            setAccounts([]);
            setCards([]);
            setSources([]);
            setCategories([]);
            setGoals([]);
            setRecurrings([]);
            setTransactions([]);
          }
        } finally {
          setInitializingSeed(false);
        }
      } else {
        setIsAuthorized(false);
        setProfile(null);
        setAccounts([]);
        setCards([]);
        setSources([]);
        setCategories([]);
        setGoals([]);
        setRecurrings([]);
        setTransactions([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Attach user-scoped real-time listeners once auth is ready, authorized & seeded
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid || !isAuthorized || initializingSeed) return;

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setProfile({
              ownerId: d.ownerId,
              displayName: d.displayName || '',
              email: d.email || '',
              initialized: Boolean(d.initialized),
              startMonth: d.startMonth || DEFAULT_START_MONTH,
            });
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
      )
    );

    const watchCollection = <T extends { id: string }>(
      colName: string,
      maxDocs: number,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      const path = `users/${uid}/${colName}`;
      const q = query(collection(db, 'users', uid, colName), where('ownerId', '==', uid), limit(maxDocs));
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as unknown as T);
            setter(items);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, path)
        )
      );
    };

    watchCollection<Account>('accounts', 50, setAccounts);
    watchCollection<CreditCard>('cards', 50, setCards);
    watchCollection<IncomeSource>('sources', 100, setSources);
    watchCollection<Category>('categories', 100, setCategories);
    watchCollection<Goal>('goals', 50, setGoals);
    watchCollection<RecurringRule>('recurrings', 200, setRecurrings);
    watchCollection<TransactionRecord>('transactions', 2000, setTransactions);

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, uid, isAuthorized, initializingSeed]);

  const dataSnapshot: AppDataSnapshot = useMemo(
    () => ({
      profile,
      accounts,
      cards,
      sources,
      categories,
      goals,
      recurrings,
      transactions,
    }),
    [profile, accounts, cards, sources, categories, goals, recurrings, transactions]
  );

  const summary = useMemo(
    () => computeMonthSummary(dataSnapshot, selectedMonth, today),
    [dataSnapshot, selectedMonth, today]
  );
  const previousSummary = useMemo(
    () => computeMonthSummary(dataSnapshot, prevMonth(selectedMonth), today),
    [dataSnapshot, selectedMonth, today]
  );
  const accountBalances = useMemo(
    () => computeAccountBalances(dataSnapshot, selectedMonth, today),
    [dataSnapshot, selectedMonth, today]
  );
  const cardMetrics = useMemo(
    () => computeCardMetrics(dataSnapshot, today),
    [dataSnapshot, today]
  );
  const todayAlerts = useMemo(
    () => computeTodayAlerts(dataSnapshot, today),
    [dataSnapshot, today]
  );
  const upcomingEntries = useMemo(
    () => buildUpcomingEntries(dataSnapshot, today > `${selectedMonth}-01` ? today : `${selectedMonth}-01`, today, 8),
    [dataSnapshot, selectedMonth, today]
  );

  if (!authReady || initializingSeed) {
    return (
      <div className="min-h-dvh bg-[#08080A] text-[#F4F4F5] flex flex-col items-center justify-center gap-4">
        <BrandLogo />
        <p className="text-xs text-zinc-400">Carregando seus dados...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  if (!isAuthorized) {
    return <AccessDeniedGate email={user.email} />;
  }

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'inicio', label: 'Início', icon: Home },
    { id: 'lancamentos', label: 'Lançamentos', icon: List },
    { id: 'fixos', label: 'Fixos', icon: Repeat },
    { id: 'contas', label: 'Contas', icon: Wallet },
    { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
  ];

  const handleEditRecurringById = (recurringId: string, fromMonth: string) => {
    const found = recurrings.find((r) => r.id === recurringId);
    if (found) {
      setRecurringModal({ open: true, rule: found, effectiveMonth: fromMonth });
    }
  };

  return (
    <div className="min-h-dvh bg-[#08080A] text-[#F4F4F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#0D0D10] border-r border-white/[0.06] p-5 justify-between z-30">
        <div className="space-y-8">
          <div className="px-1">
            <BrandLogo />
          </div>

          <button
            type="button"
            onClick={() => setNewEntryOpen(true)}
            className="w-full min-h-[44px] rounded-xl bg-[#FACC15] text-[#0A0A0C] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#EAB308] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo lançamento
          </button>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#FACC15]/12 text-[#FACC15]'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === 'fixos' && summary.pendingCount > 0 && (
                    <span className="ml-auto text-[11px] font-mono font-semibold text-[#F59E0B]">
                      {summary.pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/[0.06]">
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            onClick={() => setTab('ajustes')}
            className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
              tab === 'ajustes'
                ? 'bg-[#FACC15]/12 text-[#FACC15]'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Ajustes</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact sticky top header (<= 56px on mobile) */}
        <header className="sticky top-0 z-20 h-14 bg-[#08080A]/90 backdrop-blur-md border-b border-white/[0.06] px-4 lg:px-8 flex items-center justify-between gap-4 pt-safe">
          <div className="lg:hidden">
            <BrandLogo compact />
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-zinc-400">
            <span className="font-medium text-white">
              {tab === 'ajustes' ? 'Ajustes' : navItems.find((n) => n.id === tab)?.label}
            </span>
          </div>

          {/* Month switcher */}
          <div className="flex items-center gap-1 bg-[#111114] border border-white/[0.08] rounded-xl p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => prevMonth(m))}
              aria-label="Mês anterior"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-medium text-white whitespace-nowrap tabular-nums">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => nextMonth(m))}
              aria-label="Próximo mês"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTab('ajustes')}
            aria-label="Abrir ajustes"
            className={`lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors shrink-0 ${
              tab === 'ajustes'
                ? 'bg-[#FACC15]/15 text-[#FACC15]'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-12">
          {tab === 'inicio' && (
            <DashboardView
              summary={summary}
              previousSummary={previousSummary}
              upcomingEntries={upcomingEntries}
              todayAlerts={todayAlerts}
              categories={categories}
              sources={sources}
              onSelectEntry={setSelectedEntry}
              onNewEntry={() => setNewEntryOpen(true)}
              onGoToTab={setTab}
            />
          )}

          {tab === 'lancamentos' && (
            <LedgerView
              data={dataSnapshot}
              selectedMonth={selectedMonth}
              today={today}
              accounts={accounts}
              categories={categories}
              sources={sources}
              onSelectEntry={setSelectedEntry}
              onNewEntry={() => setNewEntryOpen(true)}
            />
          )}

          {tab === 'fixos' && (
            <RecurringView
              uid={user.uid}
              selectedMonth={selectedMonth}
              recurrings={recurrings}
              monthEntries={summary.entries}
              categories={categories}
              sources={sources}
              onNewRecurring={() =>
                setRecurringModal({ open: true, rule: null, effectiveMonth: selectedMonth })
              }
              onEditRecurring={(rule) =>
                setRecurringModal({ open: true, rule, effectiveMonth: selectedMonth })
              }
              onSelectEntry={setSelectedEntry}
              onGoToCards={() => setTab('contas')}
              onToast={showToast}
            />
          )}

          {tab === 'contas' && (
            <AccountsView
              uid={user.uid}
              selectedMonth={selectedMonth}
              accountBalances={accountBalances}
              cardMetrics={cardMetrics}
              accounts={accounts}
              categories={categories}
              sources={sources}
              goals={goals}
              onToast={showToast}
            />
          )}

          {tab === 'relatorios' && (
            <ReportsView
              data={dataSnapshot}
              selectedMonth={selectedMonth}
              today={today}
              summary={summary}
              previousSummary={previousSummary}
              accountBalances={accountBalances}
              cardMetrics={cardMetrics}
              accounts={accounts}
              categories={categories}
              sources={sources}
              onSelectMonth={(ym) => {
                setSelectedMonth(ym);
                setTab('inicio');
              }}
              onToast={showToast}
            />
          )}

          {tab === 'ajustes' && (
            <SettingsView
              user={user}
              profile={profile}
              cards={cards}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (5 tabs matching prompt verbatim) */}
      <nav
        aria-label="Navegação principal"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D0D10]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5 items-center pb-safe"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[56px] flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-[#FACC15]' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight truncate max-w-full px-1">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <OccurrenceModal
        uid={user.uid}
        entry={selectedEntry}
        accounts={accounts}
        categories={categories}
        sources={sources}
        onClose={() => setSelectedEntry(null)}
        onEditRecurring={handleEditRecurringById}
        onSaved={showToast}
      />

      <NewEntryModal
        uid={user.uid}
        open={newEntryOpen}
        defaultDate={today.slice(0, 7) === selectedMonth ? today : `${selectedMonth}-01`}
        accounts={accounts}
        categories={categories}
        sources={sources}
        onClose={() => setNewEntryOpen(false)}
        onSaved={showToast}
      />

      <RecurringModal
        uid={user.uid}
        open={recurringModal.open}
        editingRule={recurringModal.rule}
        effectiveMonth={recurringModal.effectiveMonth}
        accounts={accounts}
        categories={categories}
        sources={sources}
        onClose={() => setRecurringModal({ open: false, rule: null, effectiveMonth: selectedMonth })}
        onSaved={showToast}
      />

      {/* Offline indicator */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-6 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-semibold text-[#0A0A0C]">
          <WifiOff className="w-4 h-4" />
          Sem conexão — exibindo dados em cache
        </div>
      )}

      {/* Toast feedback */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-40 max-w-xs rounded-xl bg-[#17171C] border border-[#FACC15]/40 px-4 py-3 text-xs font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RomaCapitalShell />
    </ErrorBoundary>
  );
}
