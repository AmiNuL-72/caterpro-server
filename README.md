# CaterPro Server (API)

Express.js and MongoDB REST API for **CaterPro — Catering Service Management Platform**, powering BetterAuth sessions, JWT/JWKS verification, role-based authorization, catalog search, booking lifecycle, Stripe Checkout verification, Gemini AI recommendations, PDF generation, and analytics aggregations.

## Links

- **Live API:** https://caterpro-server-chcs.onrender.com/api/packages
- **Live Website:** https://caterpro-client-teal.vercel.app
- **Client Repository:** https://github.com/AmiNuL-72/caterpro-client

## Key Features

- **Authentication & RBAC:** BetterAuth with MongoDB adapter, Google OAuth support, JWT bearer token verification via `jose` (JWKS), and role/ownership middleware for `customer`, `manager`, and `admin`.
- **Catalog & Categories:** Backend search, category filtering, min/max price filtering, ascending/descending price sort, pagination, and protected CRUD with safe category deletion.
- **Bookings & Workflow:** Server-side total calculation (`package.price × guests`), date/guest validation with Zod, stage transitions (`Pending → Confirmed → Preparation → In Progress → Completed`), customer cancellation while `Pending`, admin hold/release moderation, and issue resolution.
- **Stripe Payment Verification:** Pay-after-service-completion flow, Checkout session creation, idempotency keys, webhook signature verification, currency/amount/booking metadata checks, and retry/refund tracking.
- **AI Assistant:** Gemini API integration constrained to live published packages with explicit guest/budget filtering and catalog fallback.
- **Analytics:** MongoDB `$facet` aggregation pipelines for statuses, monthly revenue, popular packages, totals, and awaiting payments.
- **Documents & Notifications:** Private customer PDF downloads (`pdfkit`), wishlist endpoints, inquiry inbox, and Resend email notifications.

## npm Packages Used

- `express`
- `mongodb`
- `better-auth`, `@better-auth/mongo-adapter`
- `jose`
- `stripe`
- `zod`
- `pdfkit`, `@fontsource/noto-sans-bengali`
- `mongodb-memory-server-core`

## Local Development

Use **Node.js 24**.

```bash
npm ci
cp .env.example .env
```

Set `BETTER_AUTH_SECRET` in `.env` (for example via `openssl rand -hex 32`), then run:

```bash
npm start
```

Without `MONGODB_URI`, development uses a persistent local MongoDB (`server/.data`) and writes demo credentials to `.env.demo` (never commit or share).

## Environment Variables (Production)

- `NODE_ENV=production`
- `MONGODB_URI`
- `BETTER_AUTH_SECRET`
- `ORIGIN` (public Next.js origin, no trailing slash)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional for Google OAuth)
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `GEMINI_API_KEY`, `GEMINI_MODEL` (optional override)
- `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_TEST_TO` (optional email notifications)

Configure Stripe webhooks on `/api/webhook` for: `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_failed`, and `charge.refunded`.

## Tests & Checks

```bash
npm test
npm run check:submission
npm run smoke
```

Use `npm run smoke` only with disposable local demo data.
