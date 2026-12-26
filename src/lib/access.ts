import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';

export const OWNER_EMAIL = 'djromaalcantara@gmail.com';

export interface AllowedUserEntry {
  email: string;
  addedBy: string;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return (
    email.length >= 3 &&
    email.length <= 254 &&
    /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)
  );
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  return Boolean(email && normalizeEmail(email) === OWNER_EMAIL);
}

export async function checkUserAuthorized(user: User): Promise<boolean> {
  if (!user.email || !user.emailVerified) return false;
  const email = normalizeEmail(user.email);
  if (email === OWNER_EMAIL) return true;

  try {
    const snap = await getDoc(doc(db, 'allowed_users', email));
    return snap.exists();
  } catch {
    return false;
  }
}

export function subscribeAllowedUsers(
  onData: (entries: AllowedUserEntry[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'allowed_users'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: AllowedUserEntry[] = snap.docs
        .map((d) => ({
          email: d.id,
          addedBy: String(d.data().addedBy || ''),
        }))
        .sort((a, b) => a.email.localeCompare(b.email));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'allowed_users');
    }
  );
}

export async function grantUserAccess(adminUid: string, rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    throw new Error('Informe um e-mail Google válido.');
  }
  if (email === OWNER_EMAIL) {
    throw new Error('Esta conta já é a administradora principal.');
  }
  const path = `allowed_users/${email}`;
  try {
    await setDoc(doc(db, 'allowed_users', email), {
      email,
      addedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeUserAccess(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (email === OWNER_EMAIL) {
    throw new Error('Não é possível remover a conta principal.');
  }
  const path = `allowed_users/${email}`;
  try {
    await deleteDoc(doc(db, 'allowed_users', email));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
