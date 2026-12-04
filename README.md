# PayClone: a digital wallet platform

A Paytm-style wallet built as a Turborepo monorepo. Users add money from a (mock) bank, send money to other users, and pay merchants by QR code. Merchants collect payments and get settled to their bank in batches.

The bank is simulated, so **no real money moves**. The interesting part is everything around it: service boundaries, webhooks, async payouts, and keeping balances correct when requests are retried or crash halfway.

**Live demo:** _add link_ · **Repo:** _add link_

> **Note:** all payments are simulated by a mock bank. Don't enter real card or bank details anywhere.


---

## Architecture


| Service | Type | Responsibility |
|---|---|---|
| `user-app` | Next.js | User auth, add money, send money, pay merchant by QR |
| `merchant-app` | Next.js | Merchant auth (Google), QR generation, balance and settlements |
| `bank-webhook` | Express | Receives payment results from the bank and credits wallets |
| `mock-bank-api` | Express | Simulates a bank: registers payments, delays, sends webhooks, occasionally fails |
| `mock-bank-frontend` | Next.js | The bank-hosted "confirm payment" page users are redirected to |
| `withdrawal-sweeper` | Node worker | _(Phase 2)_ Processes user withdrawals from a BullMQ queue |
| `settlement-sweeper` | Node cron | _(Phase 2)_ Batches merchant payments into settlements every 2 days |

**Why separate services?** The webhook handler is inbound and reactive (the bank calls us, we must answer fast). The sweepers are outbound and proactive (we decide when to call the bank, and the call may be slow or flaky). Keeping them apart means a slow bank call can never block incoming webhooks, and each can be deployed and scaled independently.

### Tech stack

Next.js, Express, TypeScript, Turborepo, PostgreSQL, Prisma, better-auth, Tailwind CSS, Zod. Phase 2 adds BullMQ and Redis.

### Repo structure

```
apps/
  user-app/
  merchant-app/
  bank-webhook/
  mock-bank-api/
  mock-bank-frontend/
  withdrawal-sweeper/
  settlement-sweeper/
packages/
  db/                     Prisma schema + client, shared by every service
  ui/                     shared components
  types/                  shared TypeScript types
```

---

## Core flows

### On-ramp (bank to wallet)

```mermaid
sequenceDiagram
  participant U as User
  participant A as user-app
  participant B as mock-bank-api
  participant F as mock-bank-frontend
  participant W as bank-webhook
  participant D as Postgres

  U->>A: Add money (amount)
  A->>D: Insert OnRampTransaction (Processing, token)
  A->>B: POST /payments (token, amount, API key)
  B-->>A: paymentUrl
  A-->>U: Redirect to bank page
  U->>F: Open /pay?token=...
  F->>B: GET /payments/:token (amount comes from the bank)
  U->>F: Confirm
  F->>B: POST /payments/:token/confirm
  B->>B: Simulated delay or failure
  B->>W: POST webhook (secret header)
  W->>D: Lock row, verify, credit balance, mark Success
  W-->>B: 200
  B-->>F: redirectUrl
  F-->>U: Redirect back to user-app
```

Key points:
- The **token** is generated server-side and ties a webhook to exactly one payment attempt.
- The amount shown on the bank page comes from the bank's own record, never from a URL parameter, so users can't tamper with it.
- The browser redirect happens only after the webhook round trip completes, so the balance is already updated when the user lands back.
- The webhook is **idempotent**: it locks the transaction row (`SELECT ... FOR UPDATE`), and a replayed webhook with the same outcome is a no-op. It also rejects a mismatched user or amount, and requires a shared secret header.
- If the webhook can't be delivered, the bank retries with backoff, and puts the payment back to pending so the user can retry. This is safe because of the idempotency above.

### Peer-to-peer transfer
One database transaction: debit the sender, credit the receiver, insert a `PeerTransfer`. The debit is guarded so a balance can never go negative, and rows are locked in a consistent order so two opposite transfers can't deadlock. A client-generated `idempotencyKey` makes a double-click harmless.

### Merchant QR payment
The merchant's static QR encodes their merchant ID. The user scans it (or opens the equivalent `/pay?merchantId=...` URL), enters an amount, and one transaction debits the user and inserts a `MerchantPayment`. The merchant's balance is derived from those rows (see below).

### Withdrawal (wallet to bank) _(Phase 2)_
The request returns immediately. A `WithdrawalRequest` row is created and funds move from `Balance.amount` to `Balance.locked` in the same transaction. A BullMQ job (with `jobId` equal to the row's `id`) calls the bank, using the row `id` as the idempotency key. Retries and backoff are handled by BullMQ.

### Merchant settlement _(Phase 2)_
A cron job runs every two days. In one transaction it stamps all of a merchant's unsettled payments with a new `settlementId` and inserts a `Settlement` with their sum. It then pays the bank using the settlement `id` as the idempotency key.

---

## Database schema

The schema lives in `packages/db/prisma/schema.prisma` and is shared by every service.

### Money conventions

- **Every amount is an integer in paise** (1 rupee = 100 paise). No floats, ever. The UI converts for display.
- `Balance.amount` is spendable money. `Balance.locked` is money reserved for in-flight withdrawals: not spendable, but not gone yet.
- **A merchant's unsettled balance is not stored.** It is `SUM(amount)` of their `MerchantPayment` rows where `settlementId IS NULL`.

### Entity relationships

```mermaid
erDiagram
  User ||--o| Balance : has
  User ||--o{ OnRampTransaction : makes
  User ||--o{ WithdrawalRequest : requests
  User ||--o{ PeerTransfer : sends
  User ||--o{ PeerTransfer : receives
  User ||--o{ MerchantPayment : pays
  Merchant ||--o{ MerchantPayment : receives
  Merchant ||--o{ Settlement : "is paid by"
  Settlement |o--o{ MerchantPayment : bundles
```

### Tables

**Authentication (generated by better-auth)**

| Tables | Purpose |
|---|---|
| `user`, `session`, `account`, `verification` | Identity for end users (phone OTP + password) |
| `merchant`, `merchant_session`, `merchant_account`, `merchant_verification` | Identity for merchants (Google OAuth) |

Users and merchants are deliberately **separate identities** with separate better-auth instances and tables, mirroring how real wallet apps treat consumer and merchant accounts. `Merchant` also carries a `businessName` shown to the payer after scanning a QR.

**Money tables**

| Model | What it records | Notes |
|---|---|---|
| `Balance` | One row per user: `amount` and `locked` | Created automatically by a better-auth `databaseHooks` hook when the user is created, so no user exists without a balance |
| `OnRampTransaction` | One bank-to-wallet attempt | `token` is unique and links the bank's webhook to this row. Status: `Processing` then `Success` or `Failure` |
| `PeerTransfer` | A completed user-to-user transfer | `idempotencyKey` is unique to block duplicate submits. Instant, so no status |
| `MerchantPayment` | A completed user-to-merchant payment | `settlementId` is null until a settlement sweeps it up. `idempotencyKey` is unique |
| `WithdrawalRequest` | A user's request to move wallet money to their bank | Async. Status is `Pending`, `Processing`, `Success` or `Failure`; `lastError` keeps the reason |
| `Settlement` | A batch payout to a merchant | Async. Same status lifecycle as withdrawals |

### Lifecycles

Withdrawals and settlements share one status enum, `PayoutStatus`:

```mermaid
stateDiagram-v2
  [*] --> Pending: created
  Pending --> Processing: worker picks it up
  Processing --> Success: bank confirms
  Processing --> Failure: retries exhausted
  Success --> [*]
  Failure --> [*]
```

Retries happen while a payout is `Processing`. Attempt counts and backoff are tracked by BullMQ, not duplicated in Postgres.

**Withdrawal money movement**

| Step | `amount` | `locked` |
|---|---|---|
| Request created | decreases | increases |
| Bank confirms (`Success`) | unchanged | decreases (money has left) |
| Retries exhausted (`Failure`) | increases (refund) | decreases |

The user can never spend money that is already on its way out, and a failure never loses money.

**Settlement**
1. The sweeper stamps `settlementId` on all of a merchant's unsettled payments and inserts the `Settlement` with their sum, in one transaction. A merchant with nothing unsettled is skipped.
2. The bank is paid using the settlement `id` as the idempotency key. A crash and retry reuses the same row, so a payment can never be counted twice.
3. On permanent failure, the settlement is marked `Failure` and `settlementId` is cleared on its payments, so the next run picks them up again.

### Guarantees enforced by the database

Prisma can't express `CHECK` constraints, so these are added in a migration (`prisma migrate dev --create-only`, then paste into the generated SQL):

```sql
ALTER TABLE "Balance" ADD CONSTRAINT balance_non_negative CHECK (amount >= 0 AND locked >= 0);
ALTER TABLE "PeerTransfer" ADD CONSTRAINT peer_transfer_valid CHECK (amount > 0 AND "fromUserId" <> "toUserId");
ALTER TABLE "MerchantPayment" ADD CONSTRAINT merchant_payment_positive CHECK (amount > 0);
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT withdrawal_positive CHECK (amount > 0);
ALTER TABLE "Settlement" ADD CONSTRAINT settlement_positive CHECK (amount > 0);
```

Even if application code has a bug, the database refuses to let a balance go negative or a transfer go to oneself.

### Design decisions

- **Debits are guarded, not read-then-write.** Spending uses `UPDATE ... SET amount = amount - $x WHERE "userId" = $id AND amount >= $x` and checks that a row was updated. Checking the balance in application code first would race with concurrent requests.
- **Idempotency everywhere money could move twice.** Webhooks (locked row + status check), transfers and payments (`idempotencyKey`), payouts (row `id` sent to the bank), and settlements (`settlementId` stamping).
- **Merchant balance is derived, not stored.** There is no `MerchantBalance` table to drift out of sync with the payments, and no hot row that every payment to a popular merchant would lock. The cost is a `SUM` query, which is cheap with the `(merchantId, settlementId)` index at this scale.
- **`WithdrawalRequest` and `Settlement` stay separate.** Merging them into one payout table would need two nullable foreign keys and weaker integrity.
- **Retry state lives in BullMQ.** Postgres holds the source of truth for status; the queue holds attempt counts and backoff. If a crash leaves a `Pending` row with no job, a periodic check re-enqueues it, and using the row `id` as the `jobId` makes duplicate enqueues harmless.
- **Financial rows are never cascade-deleted.** Only sessions and accounts cascade when an identity is removed.
- **The mock bank is stateless on disk.** Its payment store and its "already processed" references are in memory. That is fine for a simulator but means in-flight payments are lost on restart.

---

## Getting started

### Prerequisites
- Node.js 20.6+
- PostgreSQL
- Redis _(Phase 2 only)_

### Setup

```bash
git clone <repo-url> && cd <repo>
npm install

# create each app's .env (see below), then:
npx turbo run db:generate
cd packages/db && npx prisma migrate dev && cd ../..

npm run dev
```

### Environment variables

Each app has its own `.env`. Values used by more than one service (marked ↔) must match. Commit only the `.env.example` files, never real secrets. Generate secrets with `openssl rand -hex 32`.

```bash
# apps/bank-webhook/.env
DATABASE_URL=
MOCK_BANK_SECRET=            # ↔ mock-bank-api
PORT=4000

# apps/mock-bank-api/.env
MOCK_BANK_SECRET=            # ↔ bank-webhook
MOCK_BANK_API_KEY=           # ↔ user-app
BANK_WEBHOOK_URL=http://localhost:4000/
MOCK_BANK_FRONTEND_URL=http://localhost:3002
MOCK_BANK_DELAY_MS=3000      # simulated processing time
MOCK_BANK_FAILURE_RATE=0     # 0 to 1, e.g. 0.2 fails 20% of payments
PORT=4001

# apps/user-app/.env
DATABASE_URL=
MOCK_BANK_API_URL=http://localhost:4001
MOCK_BANK_API_KEY=           # ↔ mock-bank-api
USER_APP_URL=http://localhost:3000
# plus your better-auth variables

# apps/mock-bank-frontend/.env
NEXT_PUBLIC_MOCK_BANK_API_URL=http://localhost:4001

# apps/merchant-app/.env
DATABASE_URL=
# plus better-auth and Google OAuth variables
```

### Default ports

| App | Port |
|---|---|
| user-app | 3000 |
| merchant-app | 3001 |
| mock-bank-frontend | 3002 |
| bank-webhook | 4000 |
| mock-bank-api | 4001 |

### Trying failure modes

Set `MOCK_BANK_FAILURE_RATE=0.3` in `apps/mock-bank-api/.env` and add money a few times. Failed payments mark the transaction `Failure` and never touch the balance. Stop `bank-webhook` mid-payment to watch the bank's retry and the user's retry stay safe.

---

## Limitations

- All banking is simulated. This is a portfolio project, not a payment system.
- The mock bank keeps payment state in memory, so in-flight payments are lost on restart.
- Abandoned on-ramp attempts stay `Processing`; an expiry job is on the roadmap.
- Phone OTP delivery is stubbed for development rather than sent through a real SMS provider.

## Roadmap

- User withdrawals via BullMQ, with exponential backoff and a re-enqueue check for orphaned rows
- Merchant settlement sweeper with idempotent batching
- Real-time merchant payment alerts
- Expiry job for abandoned on-ramp attempts
- Camera-based QR scanning with a manual-entry fallback

## License

MIT