# PATAWI POS

PATAWI POS is a JavaScript Next.js App Router application for restaurant point
of sale, inventory, transaction history, and reporting.

## Requirements

- Node.js 20.19 or newer (Node.js 24.13 or newer for unit tests)
- npm
- MySQL 8 or newer
- HTTPS in production

## Installation

```bash
npm install
cp .env.example .env
npm run db:generate
```

Edit `.env` and replace every placeholder value before running the application.

## Environment variables

```env
DATABASE_URL="mysql://user:password@127.0.0.1:3306/patawi_pos"
SESSION_SECRET="random-secret-at-least-32-characters"

ALLOW_DEMO_SEED="false"
DEMO_OWNER_PASSWORD="development-only-password"
DEMO_CASHIER_PASSWORD="development-only-password"

ALLOW_OWNER_SEED="false"
OWNER_NAME="Production Owner"
OWNER_USERNAME="owner"
OWNER_EMAIL="owner@example.com"
OWNER_PASSWORD="strong-production-password"
```

- `DATABASE_URL` is the MySQL connection string.
- `SESSION_SECRET` must contain at least 32 characters.
- `ALLOW_DEMO_SEED=true` enables clearly identified DEMO data.
- `ALLOW_OWNER_SEED=true` enables the one-time owner setup script.
- Never commit `.env` or production credentials.

Generate a session secret:

```bash
openssl rand -base64 32
```

## Database setup

Create the database and a dedicated MySQL user, then set `DATABASE_URL`.

Development migration:

```bash
npm run db:migrate
```

Production migration:

```bash
npm run db:deploy
```

Validate and generate Prisma Client:

```bash
npm run db:validate
npm run db:generate
```

## DEMO seed

DEMO seed is disabled by default. Use it only in a development database:

```bash
ALLOW_DEMO_SEED=true
DEMO_OWNER_PASSWORD="DemoOwnerStrong!2026"
DEMO_CASHIER_PASSWORD="DemoCashierStrong!2026"
npm run db:seed:demo
```

DEMO records are explicitly prefixed with `[DEMO]` and must never be used for
production transaction data.

## First production OWNER

Create the first OWNER through environment variables:

```bash
export ALLOW_OWNER_SEED=true
export OWNER_NAME="PATAWI Owner"
export OWNER_USERNAME="owner"
export OWNER_EMAIL="owner@your-domain.com"
export OWNER_PASSWORD="UseAUniqueStrongPassword!"
npm run db:create-owner
```

The password must contain at least 12 characters, uppercase, lowercase,
number, and symbol. Set `ALLOW_OWNER_SEED=false` after account creation.

## Development server

```bash
npm run dev
```

Open `http://127.0.0.1:3000`.

## Testing

```bash
npm run lint
npm run test:unit
npm run build
npm run db:validate
npm run test:e2e
```

Unit tests use Node.js module mocks and do not connect to MySQL.

Browser tests require an isolated MySQL database with all migrations and the
DEMO seed applied. The default test connection is
`mysql://root:@127.0.0.1:3307/patawi_pos`; override it with `E2E_DATABASE_URL`.
Use the same URL as `DATABASE_URL` when running migrations and the seed.
Set `DEMO_OWNER_PASSWORD` and `DEMO_CASHIER_PASSWORD` to the seed passwords
if they differ from the DEMO examples above. Keep port 3000 free: Playwright
starts its own server so the tests use the intended test database.

Playwright tests require Chromium:

```bash
npx playwright install chromium
```

## Production deployment

1. Set production `DATABASE_URL` and `SESSION_SECRET`.
2. Use HTTPS and set `NODE_ENV=production`.
3. Run `npm ci`.
4. Run `npm run db:generate`.
5. Run `npm run db:deploy`.
6. Create the first OWNER using `npm run db:create-owner`.
7. Set `ALLOW_OWNER_SEED=false`.
8. Run `npm run build`.
9. Run `npm start`.

Do not run DEMO seed in production.

## Roles

- `OWNER`: Dashboard navigation; existing administrative endpoints remain role protected.
- `KASIR`: Dashboard, POS, and Inventori Stok navigation.

Server layouts, Route Handlers, and API authorization enforce role access.
Proxy redirects are only optimistic checks.

## Authentication API

- `POST /api/auth/login`
- `GET /api/auth/session`
- `POST /api/auth/logout`
- `GET /api/owner/me`
- `GET /api/cashier/me`

Sessions are signed JWT cookies with `HttpOnly`, `SameSite=Lax`, and `Secure`
in production.

## Main modules

- Owner and cashier dashboards
- Product/category/customer/table management
- Inventory movement history
- POS with Dine In and Take Away
- Saved Bills
- Cash, Transfer, and QRIS checkout
- Thermal receipt preview and reprint
- Transaction history
- Sales/financial reporting
- Excel-compatible export

## Design system

PATAWI uses Tailwind theme tokens for Forest Green, Deep Green, Sage Green,
Warm White, text, and muted text. Reusable UI components live in
`components/ui`, while owner/cashier navigation and application headers live
in `components/layout`.

## Patawi menu, roles, and Midtrans Sandbox

The Owner sidebar contains Dashboard only. The Cashier sidebar contains Dashboard,
POS, and Inventori Stok. Existing administrative URLs and APIs retain their server
authorization; removing sidebar links does not delete transaction history.

The login uses the supplied Cafe Patawi photo and logo with the monochrome theme.
POS has category filters, product photos with a local fallback, a customer-name
field, Dine In / Take Away, tables 1–10, and Cash / QRIS billing.

### Menu seed

Run migrations first, then seed the supplied 33 menu items:

```powershell
npm run db:generate
npm run db:deploy
npm run db:seed:menu
```

`npm run db:seed` now runs the same menu seeder. It upserts six categories,
33 product SKUs and tables 1–10. Existing inventory quantities, table occupancy,
accounts and transactions are preserved on repeat runs. Legacy records explicitly
marked [DEMO] are disabled in the live catalog; their history is retained.
It does not create login accounts or change passwords.

The optional original demo-account/data seed is `npm run db:seed:demo`.
Use it only in a disposable development database with `ALLOW_DEMO_SEED=true`
and explicit `DEMO_OWNER_PASSWORD` / `DEMO_CASHIER_PASSWORD`.
Run the menu seed after the demo seed to restore the Patawi catalog.

### Midtrans Sandbox configuration

Set these variables in `.env` (or `.env.local`, which takes precedence, or server environment variables online):

```dotenv
MIDTRANS_SERVER_KEY="SB-Mid-server-REPLACE_ME"
MIDTRANS_CLIENT_KEY="SB-Mid-client-REPLACE_ME"
MIDTRANS_IS_PRODUCTION="false"
```

Use the Sandbox keys from your Midtrans merchant account and activate GoPay QRIS or ShopeePay QRIS there. Snap uses the official `other_qris` channel so the generic QR code remains available on both desktop and mobile.
The Server Key stays on the backend. The Client Key is passed to Snap.js.
Keys are treated as opaque values: neither an SB- prefix nor any other prefix is required.
MIDTRANS_IS_PRODUCTION=false selects the Sandbox flow; production mode remains unsupported.
Next.js loads .env.local and .env from the project root. Existing process environment
variables take priority; .env.local takes priority over .env for the same variable.
No extra dotenv loader is installed in the payment routes. Restart Next.js after
changing environment files so the running server reloads the configuration.
This implementation intentionally uses Sandbox endpoints; it does not charge
production payments. Restart Next.js after changing the environment.

Endpoints:

- `POST /api/pos/checkout`: Cash checkout only.
- `POST /api/payments/midtrans`: validated order -> pending transaction, stock
  reservation, then a Snap token with QRIS as the sole enabled payment channel.
- `GET /api/payments/midtrans`: current cashier's pending payments for recovery.
- `POST /api/payments/midtrans/:id/status`: authenticated manual reconciliation.
- `POST /api/payments/midtrans/notification`: public webhook. The payload is only
  a trigger; the backend independently fetches the authoritative Midtrans status,
  checks the order, amount, currency and QRIS payment type, and applies it once.

Choose QRIS and press Charge to open Snap. Use Midtrans Sandbox's QRIS simulator
to complete the payment, then press **Cek status** locally. The browser callbacks
also trigger the same backend reconciliation; they cannot mark an order paid.
Pending payments remain accessible after a reload. A network timeout retains
the reservation because the remote order might still be payable.

Physical stock is reduced only when Cash succeeds or QRIS reaches verified
settlement. QRIS reserves available stock until settlement / cancellation /
denial / expiry. Duplicate status checks and notifications cannot double-debit
stock. Expired, unstarted Snap sessions are released after their explicit
15-minute blanket expiry plus a two-minute grace period on the next status check.
Keep the POS open or use the webhook / status endpoint to reconcile pending
payments; closing a popup does not cancel a remotely payable order.
A stock-zero product stays visible with **Habis** and is disabled in POS.
The Owner dashboard aggregates only PAID transactions and refreshes every
30 seconds and when focused.

When hosted, configure the Midtrans Sandbox notification URL to
`https://YOUR_DOMAIN/api/payments/midtrans/notification`, use HTTPS, set a strong
`SESSION_SECRET`, configure the hosted MySQL `DATABASE_URL`, run the migrations,
and run `npm run build` / `npm start` on a Node.js-capable host.
Localhost cannot receive remote webhooks directly; the manual status endpoint
allows local testing without a tunnel.

Official references:
[Snap integration](https://docs.midtrans.com/docs/snap-snap-integration-guide),
[Get status](https://docs.midtrans.com/reference/get-transaction-status),
[Webhook verification](https://docs.midtrans.com/docs/https-notification-webhooks),
[Snap expiry](https://docs.midtrans.com/reference/expire-a-snap-session),
[Other QRIS channel](https://docs.midtrans.com/reference/other-qris).

### Validation

```powershell
npm run lint
npm run test:unit
npm run test:pos-upgrade
npm run build
```

`test:pos-upgrade` requires local MySQL. If the application user has no CREATE DATABASE privilege, provide `PATAWI_TEST_ADMIN_DATABASE_URL` with a local test-admin connection for this command only; do not broaden the application user privileges. It creates a uniquely named
`patawi_feature_test_<timestamp>` database, applies migrations and test seeds,
runs browser tests, and drops only that newly created test database in cleanup.
It never seeds, resets, or checks out orders in the application's database.
The QRIS UI browser test stubs Snap and provider responses; the payment service
unit tests independently cover settlement, duplicate/out-of-order notification,
fraud/amount/ownership mismatch, timeout, denial and expiry.
The same isolated suite also runs a real-MySQL payment integration test with a stubbed gateway, including simultaneous settlement and competing Cash checkouts.
Live Sandbox payments require real merchant keys and a simulator transaction.

POS follows the supplied tablet reference: compact four-column menu tiles on desktop, category tiles, independent menu/cart scrolling, and Save Bill / Print Bill / Charge fixed at the bottom of billing. Smaller screens stack the panels. Catalog requests time out after 10 seconds and display a retry action instead of an indefinite loader.

The isolated browser suite defaults to port 3102 and the dedicated .next-feature-tests build directory. This keeps its cache and requests separate from the running development app on port 3000. PLAYWRIGHT_BASE_URL can override the test URL.

## Owner account management

Log in as Owner, open Dashboard, then choose **Kelola Akun**. The sidebar remains
Dashboard only. Use **Tambah Akun** to enter a full name, unique username, unique
email, initial password, role (Kasir / Owner), and active status. New users log in
with their email and password.

The account list supports search, role/status filters, profile editing, password
reset with confirmation, and activation/deactivation. Account deactivation retains
all cashier transactions and their original cashier-name snapshots.

All account endpoints require an active Owner session:

- `GET /api/owner/users`: paginated public account fields.
- `POST /api/owner/users`: create an account with a hashed password.
- `PATCH /api/owner/users/:id`: update profile, role or active status.
- `POST /api/owner/users/:id/password`: reset the password.

Passwords need at least 12 characters with uppercase/lowercase letters, a number
and a symbol. Password hashes are never returned by account endpoints.
Email, role, status or password changes invalidate previous sessions; reactivating
an account does not restore its old sessions. A user changing their own email or
resetting their own password is returned to login. The current Owner cannot
deactivate or demote their own account.

Migration `0009_account_sessions` adds the session version only to User, with
zero as its default. Existing accounts and valid legacy version-zero sessions
remain usable until a credential/access change. Run `npm run db:generate` and
`npm run db:deploy` when deploying this update, and restart Next.js after
regenerating Prisma Client.

The account browser suite uses only the disposable feature-test database. It
covers new Cashier/Owner login, profile edits, password reset, session revocation,
role changes, duplicate identifiers, denied Cashier access and preserved sales
history after deactivation.

## Postman API collection

The importable collection and environment template are in [postman/README.md](postman/README.md).
They cover every API Route Handler, use session cookies, and include request examples for account and master-data CRUD, stock, POS, QRIS, transactions, and reports.

Run `node scripts/verify-postman.mjs` to validate endpoint coverage without sending requests.
Private Postman environment files prefixed with `.env` are ignored by Git; the committed example has empty login passwords.
