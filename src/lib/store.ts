import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { prevMonth } from './dates';
import { makeSafeId, roundCents } from './format';
import {
  buildCardInvoiceRecurringId,
  SEED_ACCOUNT,
  SEED_CARDS,
  SEED_CATEGORIES,
  SEED_RECURRINGS,
  SEED_SOURCES,
} from './seed';
import {
  DEFAULT_START_MONTH,
  type Account,
  type AccountType,
  type Category,
  type CreditCard,
  type Goal,
  type IncomeSource,
  type LedgerEntry,
  type RecurringKind,
  type RecurringRule,
  type TransactionKind,
} from '../types';

function userDocRef(uid: string) {
  return doc(db, 'users', uid);
}

function subCol(uid: string, name: string) {
  return collection(db, 'users', uid, name);
}

/**
 * Ensures the signed-in user document exists and seeds the initial Jan/2027 cadastros ONCE.
 * Uses the `initialized` flag on `/users/{uid}` so seeding never repeats or duplicates.
 */
export async function ensureUserInitialized(user: User): Promise<void> {
  const uid = user.uid;
  const profilePath = `users/${uid}`;
  try {
    const snap = await getDoc(userDocRef(uid));
    if (snap.exists() && snap.data().initialized === true) {
      return;
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();

    if (!snap.exists()) {
      batch.set(userDocRef(uid), {
        ownerId: uid,
        displayName: (user.displayName || '').slice(0, 120),
        email: (user.email || '').slice(0, 254),
        initialized: true,
        startMonth: DEFAULT_START_MONTH,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      batch.update(userDocRef(uid), {
        displayName: (user.displayName || '').slice(0, 120),
        email: (user.email || '').slice(0, 254),
        initialized: true,
        startMonth: snap.data().startMonth || DEFAULT_START_MONTH,
        updatedAt: now,
      });
    }

    // Account (zeroed balance)
    batch.set(doc(db, 'users', uid, 'accounts', SEED_ACCOUNT.id), {
      ownerId: uid,
      name: SEED_ACCOUNT.name,
      type: SEED_ACCOUNT.type,
      initialBalance: 0,
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    // Income sources
    for (const s of SEED_SOURCES) {
      batch.set(doc(db, 'users', uid, 'sources', s.id), {
        ownerId: uid,
        name: s.name,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Categories
    for (const c of SEED_CATEGORIES) {
      batch.set(doc(db, 'users', uid, 'categories', c.id), {
        ownerId: uid,
        name: c.name,
        monthlyCap: 0,
        color: c.color,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Cards + automatic pending invoice rules
    for (const card of SEED_CARDS) {
      batch.set(doc(db, 'users', uid, 'cards', card.id), {
        ownerId: uid,
        name: card.name,
        limit: card.limit,
        closingDay: card.closingDay,
        dueDay: card.dueDay,
        accountId: SEED_ACCOUNT.id,
        active: true,
        deactivatedFromMonth: '',
        color: card.color,
        createdAt: now,
        updatedAt: now,
      });

      const invRuleId = buildCardInvoiceRecurringId(card.id);
      batch.set(doc(db, 'users', uid, 'recurrings', invRuleId), {
        ownerId: uid,
        kind: 'fatura_cartao',
        title: `Fatura ${card.name}`,
        hasAmount: false,
        amount: 0,
        hasEstimate: false,
        estimatedAmount: 0,
        daysOfMonth: [card.dueDay],
        startMonth: DEFAULT_START_MONTH,
        endMonth: '',
        paused: false,
        pausedFromMonth: '',
        categoryId: 'cat_cartoes',
        sourceId: '',
        accountId: SEED_ACCOUNT.id,
        cardId: card.id,
        notes: 'Informe somente o valor total da fatura fechada.',
        createdAt: now,
        updatedAt: now,
      });
    }

    // Fixed incomes, fixed investment contribution, known fixed expenses, variable Enel
    for (const rec of SEED_RECURRINGS) {
      batch.set(doc(db, 'users', uid, 'recurrings', rec.id), {
        ownerId: uid,
        kind: rec.kind,
        title: rec.title,
        hasAmount: rec.hasAmount,
        amount: rec.hasAmount ? roundCents(rec.amount) : 0,
        hasEstimate: rec.hasEstimate,
        estimatedAmount: rec.hasEstimate ? roundCents(rec.estimatedAmount) : 0,
        daysOfMonth: rec.daysOfMonth,
        startMonth: rec.startMonth,
        endMonth: '',
        paused: false,
        pausedFromMonth: '',
        categoryId: rec.categoryId,
        sourceId: rec.sourceId,
        accountId: rec.accountId,
        cardId: rec.cardId,
        notes: rec.notes,
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

// -----------------------------------------------------------------------------
// Accounts
// -----------------------------------------------------------------------------
export async function saveAccount(
  uid: string,
  payload: { id?: string; name: string; type: AccountType; initialBalance: number; active: boolean }
): Promise<string> {
  const id = payload.id || makeSafeId('acc');
  const path = `users/${uid}/accounts/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'accounts', id);
    const data = {
      name: payload.name.trim().slice(0, 80),
      type: payload.type,
      initialBalance: roundCents(payload.initialBalance),
      active: payload.active,
      updatedAt: serverTimestamp(),
    };
    if (payload.id) {
      await updateDoc(ref, data);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...data,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAccount(uid: string, accountId: string): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'accounts', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Credit Cards (Rule 4: automatic invoice rule synced on create/edit/deactivate/delete)
// -----------------------------------------------------------------------------
export async function saveCreditCard(
  uid: string,
  payload: {
    id?: string;
    name: string;
    limit: number;
    closingDay: number;
    dueDay: number;
    accountId: string;
    active: boolean;
    color: string;
    effectiveMonth: string;
    existing?: CreditCard;
  }
): Promise<string> {
  const id = payload.id || makeSafeId('card');
  const invRuleId = buildCardInvoiceRecurringId(id);
  const path = `users/${uid}/cards/${id}`;
  try {
    const batch = writeBatch(db);
    const cardRef = doc(db, 'users', uid, 'cards', id);
    const invRef = doc(db, 'users', uid, 'recurrings', invRuleId);
    const now = serverTimestamp();
    const cleanName = payload.name.trim().slice(0, 80);
    const closingDay = Math.max(1, Math.min(31, Math.floor(payload.closingDay)));
    const dueDay = Math.max(1, Math.min(31, Math.floor(payload.dueDay)));
    const deactivatedFromMonth = payload.active
      ? ''
      : payload.existing?.deactivatedFromMonth || payload.effectiveMonth;

    if (payload.id) {
      batch.update(cardRef, {
        name: cleanName,
        limit: Math.max(0, roundCents(payload.limit)),
        closingDay,
        dueDay,
        accountId: payload.accountId,
        active: payload.active,
        deactivatedFromMonth,
        color: payload.color.slice(0, 30),
        updatedAt: now,
      });

      const invSnap = await getDoc(invRef);
      if (invSnap.exists()) {
        batch.update(invRef, {
          title: `Fatura ${cleanName}`,
          daysOfMonth: [dueDay],
          accountId: payload.accountId,
          endMonth: payload.active ? '' : prevMonth(deactivatedFromMonth || payload.effectiveMonth),
          updatedAt: now,
        });
      } else if (payload.active) {
        batch.set(invRef, {
          ownerId: uid,
          kind: 'fatura_cartao',
          title: `Fatura ${cleanName}`,
          hasAmount: false,
          amount: 0,
          hasEstimate: false,
          estimatedAmount: 0,
          daysOfMonth: [dueDay],
          startMonth: payload.effectiveMonth,
          endMonth: '',
          paused: false,
          pausedFromMonth: '',
          categoryId: 'cat_cartoes',
          sourceId: '',
          accountId: payload.accountId,
          cardId: id,
          notes: 'Informe somente o valor total da fatura fechada.',
          createdAt: now,
          updatedAt: now,
        });
      }
    } else {
      batch.set(cardRef, {
        ownerId: uid,
        name: cleanName,
        limit: Math.max(0, roundCents(payload.limit)),
        closingDay,
        dueDay,
        accountId: payload.accountId,
        active: true,
        deactivatedFromMonth: '',
        color: payload.color.slice(0, 30),
        createdAt: now,
        updatedAt: now,
      });

      batch.set(invRef, {
        ownerId: uid,
        kind: 'fatura_cartao',
        title: `Fatura ${cleanName}`,
        hasAmount: false,
        amount: 0,
        hasEstimate: false,
        estimatedAmount: 0,
        daysOfMonth: [dueDay],
        startMonth: payload.effectiveMonth,
        endMonth: '',
        paused: false,
        pausedFromMonth: '',
        categoryId: 'cat_cartoes',
        sourceId: '',
        accountId: payload.accountId,
        cardId: id,
        notes: 'Informe somente o valor total da fatura fechada.',
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

/** Deactivates a card and closes future automatic invoices while preserving history. */
export async function deactivateOrEndCard(
  uid: string,
  card: CreditCard,
  fromMonth: string
): Promise<void> {
  const path = `users/${uid}/cards/${card.id}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'users', uid, 'cards', card.id), {
      active: false,
      deactivatedFromMonth: fromMonth,
      updatedAt: now,
    });
    const invRuleId = buildCardInvoiceRecurringId(card.id);
    const invRef = doc(db, 'users', uid, 'recurrings', invRuleId);
    const invSnap = await getDoc(invRef);
    if (invSnap.exists()) {
      batch.update(invRef, {
        endMonth: prevMonth(fromMonth),
        updatedAt: now,
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Sources & Categories & Goals
// -----------------------------------------------------------------------------
export async function saveSource(
  uid: string,
  payload: { id?: string; name: string; active: boolean }
): Promise<string> {
  const id = payload.id || makeSafeId('src');
  const path = `users/${uid}/sources/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'sources', id);
    if (payload.id) {
      await updateDoc(ref, {
        name: payload.name.trim().slice(0, 80),
        active: payload.active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        name: payload.name.trim().slice(0, 80),
        active: payload.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSource(uid: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'sources', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/sources/${id}`);
  }
}

export async function saveCategory(
  uid: string,
  payload: { id?: string; name: string; monthlyCap: number; color: string; active: boolean }
): Promise<string> {
  const id = payload.id || makeSafeId('cat');
  const path = `users/${uid}/categories/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'categories', id);
    const data = {
      name: payload.name.trim().slice(0, 80),
      monthlyCap: Math.max(0, roundCents(payload.monthlyCap)),
      color: payload.color.slice(0, 30),
      active: payload.active,
      updatedAt: serverTimestamp(),
    };
    if (payload.id) {
      await updateDoc(ref, data);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...data,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCategory(uid: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/categories/${id}`);
  }
}

export async function saveGoal(
  uid: string,
  payload: {
    id?: string;
    title: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: string;
    notes: string;
    active: boolean;
  }
): Promise<string> {
  const id = payload.id || makeSafeId('goal');
  const path = `users/${uid}/goals/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'goals', id);
    const data = {
      title: payload.title.trim().slice(0, 100),
      targetAmount: Math.max(0.01, roundCents(payload.targetAmount)),
      currentAmount: Math.max(0, roundCents(payload.currentAmount)),
      targetDate: payload.targetDate || '',
      notes: payload.notes.trim().slice(0, 400),
      active: payload.active,
      updatedAt: serverTimestamp(),
    };
    if (payload.id) {
      await updateDoc(ref, data);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...data,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteGoal(uid: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/goals/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Recurring Rules (create, update, pause/resume, end, edit this & future)
// -----------------------------------------------------------------------------
export async function saveRecurringRule(
  uid: string,
  payload: {
    id?: string;
    kind: RecurringKind;
    title: string;
    hasAmount: boolean;
    amount: number;
    hasEstimate: boolean;
    estimatedAmount: number;
    daysOfMonth: number[];
    startMonth: string;
    endMonth: string;
    paused: boolean;
    pausedFromMonth: string;
    categoryId: string;
    sourceId: string;
    accountId: string;
    cardId: string;
    notes: string;
  }
): Promise<string> {
  const id = payload.id || makeSafeId('rec');
  const path = `users/${uid}/recurrings/${id}`;
  const cleanDays = Array.from(
    new Set(payload.daysOfMonth.map((d) => Math.max(1, Math.min(31, Math.floor(d)))))
  )
    .slice(0, 2)
    .sort((a, b) => a - b);

  try {
    const ref = doc(db, 'users', uid, 'recurrings', id);
    const data = {
      kind: payload.kind,
      title: payload.title.trim().slice(0, 120),
      hasAmount: payload.hasAmount,
      amount: payload.hasAmount ? Math.max(0, roundCents(payload.amount)) : 0,
      hasEstimate: payload.hasEstimate,
      estimatedAmount: payload.hasEstimate ? Math.max(0, roundCents(payload.estimatedAmount)) : 0,
      daysOfMonth: cleanDays.length ? cleanDays : [1],
      startMonth: payload.startMonth,
      endMonth: payload.endMonth || '',
      paused: payload.paused,
      pausedFromMonth: payload.paused ? payload.pausedFromMonth : '',
      categoryId: payload.categoryId || '',
      sourceId: payload.sourceId || '',
      accountId: payload.accountId || '',
      cardId: payload.cardId || '',
      notes: payload.notes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    };
    if (payload.id) {
      await updateDoc(ref, data);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...data,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function pauseRecurringRule(
  uid: string,
  rule: RecurringRule,
  fromMonth: string
): Promise<void> {
  const path = `users/${uid}/recurrings/${rule.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'recurrings', rule.id), {
      paused: true,
      pausedFromMonth: fromMonth,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resumeRecurringRule(uid: string, rule: RecurringRule): Promise<void> {
  const path = `users/${uid}/recurrings/${rule.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'recurrings', rule.id), {
      paused: false,
      pausedFromMonth: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function endRecurringRule(
  uid: string,
  rule: RecurringRule,
  endFromMonth: string
): Promise<void> {
  const path = `users/${uid}/recurrings/${rule.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'recurrings', rule.id), {
      endMonth: prevMonth(endFromMonth),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Splits a recurring rule at `effectiveMonth` ("Esta e as futuras"):
 * closes the old rule at `prevMonth(effectiveMonth)` and creates a new rule starting at `effectiveMonth`.
 * Preserves 100% of past history untouched.
 */
export async function updateRecurringFromMonth(
  uid: string,
  existingRule: RecurringRule,
  effectiveMonth: string,
  updatedFields: {
    title: string;
    hasAmount: boolean;
    amount: number;
    hasEstimate: boolean;
    estimatedAmount: number;
    daysOfMonth: number[];
    categoryId: string;
    sourceId: string;
    accountId: string;
    notes: string;
  }
): Promise<void> {
  if (effectiveMonth <= existingRule.startMonth) {
    await saveRecurringRule(uid, {
      ...existingRule,
      ...updatedFields,
      id: existingRule.id,
    });
    return;
  }

  const newId = makeSafeId('rec');
  const path = `users/${uid}/recurrings/${existingRule.id}`;
  const cleanDays = Array.from(
    new Set(updatedFields.daysOfMonth.map((d) => Math.max(1, Math.min(31, Math.floor(d)))))
  )
    .slice(0, 2)
    .sort((a, b) => a - b);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'users', uid, 'recurrings', existingRule.id), {
      endMonth: prevMonth(effectiveMonth),
      updatedAt: now,
    });

    batch.set(doc(db, 'users', uid, 'recurrings', newId), {
      ownerId: uid,
      kind: existingRule.kind,
      title: updatedFields.title.trim().slice(0, 120),
      hasAmount: updatedFields.hasAmount,
      amount: updatedFields.hasAmount ? Math.max(0, roundCents(updatedFields.amount)) : 0,
      hasEstimate: updatedFields.hasEstimate,
      estimatedAmount: updatedFields.hasEstimate ? Math.max(0, roundCents(updatedFields.estimatedAmount)) : 0,
      daysOfMonth: cleanDays.length ? cleanDays : existingRule.daysOfMonth,
      startMonth: effectiveMonth,
      endMonth: existingRule.endMonth,
      paused: false,
      pausedFromMonth: '',
      categoryId: updatedFields.categoryId,
      sourceId: updatedFields.sourceId,
      accountId: updatedFields.accountId,
      cardId: existingRule.cardId,
      notes: updatedFields.notes.trim().slice(0, 500),
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Transactions & Deterministic Occurrence Overrides (NO duplicate invoices!)
// -----------------------------------------------------------------------------
export async function upsertOccurrenceValue(
  uid: string,
  entry: LedgerEntry,
  update: {
    hasAmount: boolean;
    amount: number;
    hasEstimate?: boolean;
    estimatedAmount?: number;
    date?: string;
    title?: string;
    categoryId?: string;
    sourceId?: string;
    accountId?: string;
    notes?: string;
  }
): Promise<void> {
  const path = `users/${uid}/transactions/${entry.id}`;
  try {
    const ref = doc(db, 'users', uid, 'transactions', entry.id);
    const snap = await getDoc(ref);
    const hasEstimate = update.hasEstimate !== undefined ? update.hasEstimate : entry.hasEstimate;
    const estimatedAmount =
      update.estimatedAmount !== undefined
        ? Math.max(0, roundCents(update.estimatedAmount))
        : entry.estimatedAmount;

    const commonData = {
      kind: entry.kind,
      title: (update.title ?? entry.title).trim().slice(0, 120),
      date: update.date ?? entry.date,
      dueMonth: entry.isInvoice ? entry.dueMonth : (update.date ?? entry.date).slice(0, 7),
      hasAmount: update.hasAmount,
      amount: update.hasAmount ? Math.max(0, roundCents(update.amount)) : 0,
      hasEstimate,
      estimatedAmount: hasEstimate ? estimatedAmount : 0,
      categoryId: update.categoryId !== undefined ? update.categoryId : entry.categoryId,
      sourceId: update.sourceId !== undefined ? update.sourceId : entry.sourceId,
      accountId: update.accountId !== undefined ? update.accountId : entry.accountId,
      toAccountId: entry.toAccountId || '',
      cardId: entry.cardId || '',
      recurringId: entry.recurringId || '',
      occurrenceKey: entry.occurrenceKey || '',
      closingDate: entry.closingDate || '',
      notes: (update.notes !== undefined ? update.notes : entry.notes).trim().slice(0, 500),
      deleted: false,
      isManual: entry.isManual,
      updatedAt: serverTimestamp(),
    };

    if (snap.exists()) {
      await updateDoc(ref, commonData);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...commonData,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteOccurrence(uid: string, entry: LedgerEntry): Promise<void> {
  const path = `users/${uid}/transactions/${entry.id}`;
  try {
    const ref = doc(db, 'users', uid, 'transactions', entry.id);
    if (entry.isManual) {
      await deleteDoc(ref);
      return;
    }

    // Soft tombstone so virtual recurring occurrence never resurrects
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        deleted: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        kind: entry.kind,
        title: entry.title.slice(0, 120),
        date: entry.date,
        dueMonth: entry.dueMonth,
        hasAmount: false,
        amount: 0,
        hasEstimate: false,
        estimatedAmount: 0,
        categoryId: entry.categoryId || '',
        sourceId: entry.sourceId || '',
        accountId: entry.accountId || '',
        toAccountId: entry.toAccountId || '',
        cardId: entry.cardId || '',
        recurringId: entry.recurringId || '',
        occurrenceKey: entry.occurrenceKey || '',
        closingDate: entry.closingDate || '',
        notes: '',
        deleted: true,
        isManual: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createManualTransaction(
  uid: string,
  payload: {
    kind: Extract<TransactionKind, 'ganho_avulso' | 'gasto_avulso' | 'transferencia'>;
    title: string;
    date: string;
    amount: number;
    categoryId: string;
    sourceId: string;
    accountId: string;
    toAccountId: string;
    notes: string;
  }
): Promise<string> {
  const id = makeSafeId('tx');
  const path = `users/${uid}/transactions/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'transactions', id), {
      ownerId: uid,
      kind: payload.kind,
      title: payload.title.trim().slice(0, 120),
      date: payload.date,
      dueMonth: payload.date.slice(0, 7),
      hasAmount: true,
      amount: Math.max(0, roundCents(payload.amount)),
      hasEstimate: false,
      estimatedAmount: 0,
      categoryId: payload.categoryId || '',
      sourceId: payload.sourceId || '',
      accountId: payload.accountId || '',
      toAccountId: payload.toAccountId || '',
      cardId: '',
      recurringId: '',
      occurrenceKey: '',
      closingDate: '',
      notes: payload.notes.trim().slice(0, 500),
      deleted: false,
      isManual: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Rule 11: "Zerar valores" confirmed
 * Deletes transactions, recurrings, and goals; preserves accounts, cards, sources, and categories.
 * Resets active cards' automatic monthly invoice rules as pending without old values.
 */
export async function resetValuesPreserveCatalogs(
  uid: string,
  cards: CreditCard[],
  startMonth: string
): Promise<void> {
  const basePath = `users/${uid}`;
  try {
    const [txSnap, recSnap, goalSnap] = await Promise.all([
      getDocs(subCol(uid, 'transactions')),
      getDocs(subCol(uid, 'recurrings')),
      getDocs(subCol(uid, 'goals')),
    ]);

    const refsToDelete = [
      ...txSnap.docs.map((d) => d.ref),
      ...recSnap.docs.map((d) => d.ref),
      ...goalSnap.docs.map((d) => d.ref),
    ];

    // Commit deletes in safe chunks of 400
    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    // Re-create pending invoice rules for active cards so they come back empty
    const activeCards = cards.filter((c) => c.active);
    if (activeCards.length > 0) {
      const batch = writeBatch(db);
      const now = serverTimestamp();
      for (const card of activeCards) {
        const invRuleId = buildCardInvoiceRecurringId(card.id);
        batch.set(doc(db, 'users', uid, 'recurrings', invRuleId), {
          ownerId: uid,
          kind: 'fatura_cartao',
          title: `Fatura ${card.name}`,
          hasAmount: false,
          amount: 0,
          hasEstimate: false,
          estimatedAmount: 0,
          daysOfMonth: [card.dueDay],
          startMonth,
          endMonth: '',
          paused: false,
          pausedFromMonth: '',
          categoryId: 'cat_cartoes',
          sourceId: '',
          accountId: card.accountId || '',
          cardId: card.id,
          notes: 'Informe somente o valor total da fatura fechada.',
          createdAt: now,
          updatedAt: now,
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, basePath);
  }
}

export type { Account, Category, CreditCard, Goal, IncomeSource, RecurringRule };
