# PATAWI POS

PATAWI POS is a JavaScript Next.js App Router application for restaurant point
of sale, inventory, transaction history, and reporting.

## Requirements

- Node.js 20 or newer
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
npm run db:seed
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
npm run build
npm run db:validate
npm run test:e2e
```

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

- `OWNER`: full application access.
- `KASIR`: POS, personal history, and personal dashboard.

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
