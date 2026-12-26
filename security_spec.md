# Roma Capital — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document lives under `/users/{userId}/...`. Only the authenticated, email-verified user whose `request.auth.uid == userId` AND `data.ownerId == request.auth.uid` can read, list, create, update, or delete any document.
2. **PII Protection**: `/users/{userId}` holds `email` and `displayName`. Blanket reads are forbidden; `get` is restricted strictly to `isOwner(userId)` with `email_verified == true`. `list` on `/users` is completely denied.
3. **Zero Unbounded Arrays**: `daysOfMonth` on `RecurringRule` is bounded to `1 <= size <= 2`, and index 0 (and 1 if present) must be integers between `1` and `31`.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never change on `update`. `createdAt` must equal `request.time` on `create`; `updatedAt` must equal `request.time` on both `create` and `update`.
5. **No Shadow Fields**: Every `create` enforces `keys().hasAll(...) && keys().hasOnly(...)`; every `update` uses action-based branches with `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
6. **Card Invoice Anti-Duplication**: Every `fatura_cartao` recurring rule uses a deterministic ID (`card_inv_${cardId}`), and every monthly invoice occurrence override uses `inv_${cardId}_${YYYYMM}`. Rules enforce valid ID pattern `^[a-zA-Z0-9_\-]+$` and max length `128`.
7. **Variable Values Never Treated as Zero**: Variable expenses and card invoices persist `hasAmount: boolean` alongside `amount: number` (`0` when `hasAmount == false`), plus `hasEstimate: boolean` and `estimatedAmount: number`.
8. **Calendar Date Integrity**: All dates match `^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$` and months match `^\d{4}-(0[1-9]|1[0-2])$`.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Cross-user read: User B requests `GET /users/{userA}/transactions/tx1`.
2. Cross-user list: User B requests `LIST /users/{userA}/accounts`.
3. Owner spoofing on create: User A creates `/users/{userA}/accounts/acc1` with `ownerId: "userB"`.
4. Unverified email write: User A with `email_verified: false` creates `/users/{userA}/accounts/acc1`.
5. Shadow field injection on create: User A creates `/users/{userA}/categories/cat1` with extra field `isAdmin: true`.
6. Shadow field injection on update: User A updates `/users/{userA}/categories/cat1` with extra field `role: "admin"`.
7. Immutable `ownerId` mutation: User A updates `/users/{userA}/cards/card1` changing `ownerId`.
8. Spoofed timestamp on create: User A creates `/users/{userA}/sources/src1` with hardcoded `createdAt` instead of `request.time`.
9. Invalid document ID poisoning: User A creates `/users/{userA}/transactions/bad$id!with*symbols` or 200-char ID.
10. Oversized string DoW: User A creates `/users/{userA}/transactions/tx1` with 10KB `notes`.
11. Unbounded array attack: User A creates `/users/{userA}/recurrings/rec1` with `daysOfMonth: [1, 2, 3, 4, 5]`.
12. Invalid date format: User A creates `/users/{userA}/transactions/tx1` with `date: "2027-13-45"`.
