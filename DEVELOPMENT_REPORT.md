# PATAWI POS Development Report

Test date: 2026-12-14

## Scope

This report covers authentication, authorization, master data, inventory,
POS, Saved Bills, checkout, receipts, transaction history, reporting,
database integrity, security, and browser testing.

## Test environment

- Node.js 24.13.1
- npm 11.8.0
- Next.js 16.5.1
- React 19.3.1
- Prisma 7.10.1
- MySQL 8.0.30 on isolated test port 3307
- Playwright Chromium

The temporary MySQL database was initialized separately and was not the
shared Laragon production database.

## Passed validation

### Static and build checks

- ESLint: passed
- Next.js production build: passed
- Prisma schema validation: passed
- Prisma migration status: 7 migrations applied
- Production dependency audit: 0 vulnerabilities
- Playwright browser tests: 4 passed

### Authentication and authorization

- OWNER login: passed
- KASIR login: passed
- Wrong password: 401
- Invalid login input: 400
- Unauthenticated API: 401
- OWNER access to OWNER API: 200
- OWNER access to KASIR API: 403
- KASIR access to OWNER API: 403
- KASIR access to KASIR API: 200
- Direct URL cashier-to-owner redirect: passed
- Direct URL owner-to-cashier redirect: passed
- Logout and session invalidation: passed
- Inactive user session validation: 401
- Password storage format: bcrypt `$2b$12$`
- Session cookie: HttpOnly, SameSite=Lax, Secure in production

### Master data

- Category create: passed
- Category delete with product dependency: 409
- Product create: passed
- Product update: passed
- Product delete with history: safely deactivated
- Customer create/search/update: passed
- Walk-in Customer selection: passed
- Owner table create/update/search: passed
- Product image upload: passed
- Invalid image format: 400

### Inventory

- RESTOCK movement: passed
- Stock adjustment: passed
- Stock out/RETURN movement: passed
- Movement history: passed
- Cashier inventory read: passed
- Cashier inventory write: 405

### POS and checkout

- Dine In Saved Bill: passed
- Take Away Saved Bill: passed
- Saved Bill reopen: passed
- Saved Bill edit: passed
- Saved Bill cancel: passed
- Dine In table status OCCUPIED: passed
- Checkout table status AVAILABLE: passed
- Cash checkout: passed
- Transfer checkout with confirmation: passed
- QRIS checkout with confirmation: passed
- Transfer without confirmation: 400
- Cash below total: 400
- Negative stock checkout: 400
- Idempotency duplicate checkout: same transaction returned
- Concurrent table checkout: one request succeeded, one request failed
- Table claim cleanup: passed

### Transactions and reports

- Cashier personal history: passed
- Owner full history: passed
- Transaction detail: passed
- Reprint did not create a new transaction: passed
- Search and date/payment/order filters: passed
- Sales report database aggregates: passed
- Source transaction traceability: passed
- Excel-compatible export: passed
- Report print CSS: passed

### Database integrity

- Negative stock failures: 0
- Duplicate idempotency keys: 0
- Transaction total mismatch: 0
- Payment amount mismatch: 0
- Saved Bill counted as sale: 0

## Critical issue found and fixed

Concurrent direct checkout of the same table initially allowed two cashiers to
complete the same table. The fix added `TableClaim` with a unique table claim,
Serializable transaction isolation, and `FOR UPDATE` table locking.

The synchronized concurrent test then produced exactly one success and one
400 rejection.

## Browser receipt tests

Playwright generated PDF files for both:

- 58mm thermal receipt
- 80mm thermal receipt

The generated PDF files were non-empty and the receipt preview width selectors
were verified.

Actual thermal hardware was not available, so physical printer behavior is
not certified.

## Features successfully implemented

- Owner and cashier authentication
- Role authorization and protected APIs
- PATAWI design system
- Owner/cashier dashboards
- Product/category/customer/table management
- Inventory movement history
- POS product-first interface
- Dine In and Take Away
- Saved Bills lifecycle
- Cash/Transfer/QRIS checkout
- Idempotent checkout
- Thermal receipt preview/reprint
- Transaction history and detail
- Sales/financial reports
- Excel-compatible export

## Remaining configuration or external validation

The application is development-tested but is not certified production-ready
until the following are completed:

1. Configure a production MySQL user and database.
2. Configure a unique production `SESSION_SECRET`.
3. Deploy behind HTTPS.
4. Create the first OWNER through `npm run db:create-owner`.
5. Configure business settings such as name, address, receipt footer,
   paper width, tax, and service charge.
6. Test actual thermal printers for 58mm and 80mm.
7. Test production backup, restore, monitoring, and logging.
8. Implement and test refund/void workflow if required by operations.
9. Add explicit Origin/CSRF checks if production policy requires them beyond
   SameSite=Lax and JSON request content types.

## Final conclusion

PATAWI POS has a complete development implementation and passed the available
lint, build, schema, API, database integrity, concurrency, and browser tests.
It must not be described as production-ready until the external configuration,
HTTPS deployment, physical printer validation, and production operational
checks above are completed.
