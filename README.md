# CaterPro Server

CaterPro's Express API manages catering packages, event bookings and payments in Bangladesh. It stores data in MongoDB and checks the signed-in user's role and ownership before handling protected requests.

[Live website](https://caterpro-client-as10.vercel.app) · [Public package API](https://caterpro-server-chcs.onrender.com/api/packages) · [Client repository](https://github.com/AmiNuL-72/caterpro-client)

## Run locally

Use Node.js 24 and npm. From a fresh clone, install the dependencies and create a local configuration file.

```bash
npm ci
cp .env.example .env
openssl rand -hex 32
```

1. Copy the generated value into `BETTER_AUTH_SECRET` in `.env`. Keep `ORIGIN=http://localhost:3000`.
2. Leave `MONGODB_URI` empty for local demo data. The first launch may download a MongoDB binary.
3. Run `npm start`. Check [the package list](http://127.0.0.1:4000/api/packages) and start the [client](https://github.com/AmiNuL-72/caterpro-client#run-locally).
4. Open the local `.env.demo` file for customer, manager and admin logins. Each line contains an email and a password. Keep this file private.

Local demo data persists in `.data/`. Supplying a MongoDB URI skips demo seeding. The server uses the `caterpro` database. Production requires a MongoDB URI.

## Booking rules

- Customers select a published package. The server validates the event date and minimum guest count, stores the selected menu and calculates the total in BDT.
- Customers can cancel pending requests. Managers can reject them or move them through **Pending → Confirmed → Preparation → In Progress → Completed**.
- Admins can pause a booking for review, release it and resolve customer reports. Managers cannot advance a paused booking.
- Customers can download their own approved booking PDF. The document uses the fixed booking price.
- Stripe Checkout accepts a single full payment after completion. The webhook verifies the signature, session, booking metadata, amount and currency. Failed attempts remain in the history. Only paid, completed bookings qualify for a review.

## API guide

All routes below use the `/api` prefix. Protected requests require the Better Auth session cookie and a bearer token from `GET /api/auth/token`.

| Routes | Purpose |
| --- | --- |
| `/packages`, `/packages/:id`, `/categories` | Public catalog, search, price filters, sorting and pagination |
| `/chat` | Recommend eligible packages using the current catalog, guest count and budget |
| `/me`, `/users` | Profile updates and admin account management |
| `/manage`, `/stats` | Staff catalog and role-specific analytics |
| `/wishlist`, `/wishlist/:id` | Customer favorites |
| `/bookings`, `/bookings/:id`, `/bookings/:id/pdf` | Booking requests, status changes, issues, reviews and PDF downloads |
| `/pay/:id`, `/webhook` | Stripe Checkout and verified payment updates |
| `/inquiries`, `/newsletter` | Contact and partner messages, admin inbox and unique newsletter subscriptions |

## Configuration

| Variables | Purpose |
| --- | --- |
| `ORIGIN`, `BETTER_AUTH_SECRET` | Client origin without a trailing slash and a private authentication secret |
| `NODE_ENV`, `MONGODB_URI`, `PORT` | Use `production` on the host. The default port is 4000. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in through the client origin |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe Sandbox credentials for the demo |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Assistant access and optional model selection |
| `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_TEST_TO` | Booking, confirmation and payment notifications |

Set the Stripe webhook destination to the server's `/api/webhook` endpoint. Subscribe to `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_failed` and `charge.refunded`.

For Resend test mode, set `RESEND_TEST_TO` to the Resend account email. Only bookings belonging to that address trigger test emails. For wider delivery, use a verified sender domain and clear the test recipient.

## Verification

| Command | What it checks |
| --- | --- |
| `npm test` | Booking rules, recommendations, configuration and payment handling |
| `npm run smoke` | Role access, bookings, catalog operations, inquiries and newsletter validation on a running local demo server |
| `npm run check:submission` | Required deployment settings and Stripe test-key formats |

The smoke test writes demo records. Run it against disposable local data. The submission check validates configuration formats. Verify the live integrations separately.

## Packages used

Express, MongoDB, Better Auth, the Better Auth MongoDB adapter, jose, Zod, Stripe, PDFKit, Fontsource Noto Sans Bengali and mongodb-memory-server-core. Gemini and Resend use Node's built-in fetch.
