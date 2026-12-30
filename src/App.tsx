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
import { LiquidGlassCapsule, useLiquidGlassCapsule, type LiquidCapsuleItem } from './components/LiquidGlassCapsule';
import { NewEntryModal } from './components/NewEntryModal';
import { OccurrenceModal } from './components/OccurrenceModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RecurringModal } from './components/RecurringModal';
import { checkUserAuthorized } from './lib/access';
import {
  formatMonthKey,
  formatMonthLabel,
  formatMonthShortOnly,
  getCurrentMonthFortaleza,
  getTodayFortaleza,
  parseMonth,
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
  const [hasHostingBadge, setHasHostingBadge] = useState(false);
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

  // Detect floating Netlify badge/drawer so mobile bottom navigation never gets covered
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const isNetlifyHost = /(^|\.)netlify\.(app|com|live)$/i.test(window.location.hostname);

    const checkBadge = () => {
      if (isNetlifyHost) {
        setHasHostingBadge(true);
        return;
      }
      const badgeEl = document.querySelector(
        '[data-netlify-deploy-id], #netlify-drawer, netlify-drawer, iframe[title*="netlify" i], iframe[src*="netlify" i], body > a[href*="netlify.com"]'
      );
      setHasHostingBadge(Boolean(badgeEl));
    };

    checkBadge();
    const observer = new MutationObserver(checkBadge);
    observer.observe(document.body, { childList: true });
    return () => observer.disconnect();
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

  // Dual-edge spring capsules for sidebar (vertical) and mobile dock (horizontal)
  const sidebarCapsule = useLiquidGlassCapsule({
    activeId: tab,
    orientation: 'vertical',
  });
  const mobileCapsule = useLiquidGlassCapsule({
    activeId: tab,
    orientation: 'horizontal',
  });

  const { year: selectedYear, month: selectedMonthNum } = parseMonth(selectedMonth);
  const monthCapsuleItems: LiquidCapsuleItem[] = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) => {
        const m = idx + 1;
        const ym = formatMonthKey(selectedYear, m);
        return {
          id: ym,
          label: formatMonthShortOnly(m),
          ariaLabel: formatMonthLabel(ym),
        };
      }),
    [selectedYear]
  );

  const shiftSelectedYear = (delta: number) => {
    setSelectedMonth(formatMonthKey(selectedYear + delta, selectedMonthNum));
  };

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
      <aside className="liquid-glass-sidebar hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 p-5 justify-between z-30">
        <div className="space-y-7">
          <div className="px-1">
            <BrandLogo />
          </div>

          <button
            type="button"
            onClick={() => setNewEntryOpen(true)}
            className="liquid-glass-cta w-full min-h-[44px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo lançamento
          </button>

          <nav
            ref={sidebarCapsule.containerRef}
            aria-label="Menu principal"
            className="relative space-y-1"
          >
            <div
              ref={sidebarCapsule.capsuleRef}
              aria-hidden="true"
              className="liquid-glass-capsule liquid-glass-capsule-gold top-0 left-0 opacity-0 !rounded-2xl"
            />
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  ref={sidebarCapsule.registerItem(item.id)}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative z-10 w-full min-h-[46px] px-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'text-[#FDE047]' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'liquid-glass-icon-active text-[#FDE047]' : 'liquid-glass-icon text-zinc-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span>{item.label}</span>
                  {item.id === 'fixos' && summary.pendingCount > 0 && (
                    <span className="ml-auto mr-1 text-[11px] font-mono font-semibold text-[#F59E0B] tabular-nums">
                      {summary.pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/[0.08]">
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            onClick={() => setTab('ajustes')}
            className={`w-full min-h-[46px] px-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'ajustes'
                ? 'liquid-glass-capsule-gold text-[#FDE047]'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                tab === 'ajustes' ? 'liquid-glass-icon-active text-[#FDE047]' : 'liquid-glass-icon text-zinc-300'
              }`}
            >
              <Settings className="w-4 h-4" />
            </span>
            <span>Ajustes</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact sticky top header: pt-safe sits ABOVE the 56px content row so logo & year never clip */}
        <header className="liquid-glass-bar sticky top-0 z-20 border-b border-white/[0.1] pt-safe">
          <div className="h-14 px-4 lg:px-8 flex items-center justify-between gap-3">
          <div className="lg:hidden">
            <BrandLogo compact />
          </div>

          <div className="hidden lg:flex items-center gap-2.5 text-sm">
            <span className="font-display font-bold text-white tracking-tight">
              {tab === 'ajustes' ? 'Ajustes' : navItems.find((n) => n.id === tab)?.label}
            </span>
            {tab !== 'ajustes' && (
              <span className="text-xs text-zinc-400 tabular-nums">
                · {formatMonthLabel(selectedMonth)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact year switcher */}
            <div className="liquid-glass-track flex items-center gap-0.5 rounded-full p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => shiftSelectedYear(-1)}
                aria-label="Ano anterior"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-mono font-semibold text-white whitespace-nowrap tabular-nums">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => shiftSelectedYear(1)}
                aria-label="Próximo ano"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTab('ajustes')}
              aria-label="Abrir ajustes"
              className={`lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors shrink-0 cursor-pointer ${
                tab === 'ajustes'
                  ? 'liquid-glass-icon-active text-[#FDE047]'
                  : 'liquid-glass-icon text-zinc-200 hover:text-white'
              }`}
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
          </div>
        </header>

        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 lg:pb-12 space-y-5 ${
            hasHostingBadge ? 'pb-44' : 'pb-28'
          }`}
        >
          {/* Liquid Glass sliding month bar */}
          {tab !== 'ajustes' && (
            <LiquidGlassCapsule
              items={monthCapsuleItems}
              value={selectedMonth}
              onChange={setSelectedMonth}
              tone="gold"
              size="sm"
              scrollable
              ariaLabel="Selecionar mês"
              className="w-full"
              itemClassName="flex-1 justify-center min-w-[54px] tabular-nums"
            />
          )}

          <div key={`${tab}-${tab === 'ajustes' ? 'fixed' : selectedMonth}`} className="liquid-fade-in">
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
          </div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (5 tabs matching prompt verbatim) */}
      <nav
        aria-label="Navegação principal"
        className={`liquid-glass-dock lg:hidden fixed z-30 px-1.5 pt-1.5 ${
          hasHostingBadge
            ? 'inset-x-2 bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+3.5rem)] pb-1.5 rounded-2xl border border-white/[0.14]'
            : 'inset-x-0 bottom-0 pb-safe'
        }`}
      >
        <div
          ref={mobileCapsule.containerRef}
          className="relative grid grid-cols-5 items-center"
        >
          <div
            ref={mobileCapsule.capsuleRef}
            aria-hidden="true"
            className="liquid-glass-capsule liquid-glass-capsule-gold top-0 left-0 opacity-0 !rounded-2xl"
          />
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                ref={mobileCapsule.registerItem(item.id)}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative z-10 min-h-[58px] py-1.5 flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors cursor-pointer ${
                  active ? 'text-[#FDE047]' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span
                  className={`w-8 h-7 rounded-xl flex items-center justify-center ${
                    active ? 'liquid-glass-icon-active text-[#FDE047]' : 'liquid-glass-icon text-zinc-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-[10px] font-semibold tracking-tight truncate max-w-full px-1">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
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
        <div
          className={`fixed lg:bottom-6 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-semibold text-[#0A0A0C] ${
            hasHostingBadge ? 'bottom-36' : 'bottom-20'
          }`}
        >
          <WifiOff className="w-4 h-4" />
          Sem conexão — exibindo dados em cache
        </div>
      )}

      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed lg:bottom-6 right-4 z-40 max-w-xs rounded-xl bg-[#17171C] border border-[#FACC15]/40 px-4 py-3 text-xs font-medium text-white shadow-xl ${
            hasHostingBadge ? 'bottom-36' : 'bottom-20'
          }`}
        >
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
