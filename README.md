# CaterPro API

Express API for role access, catalog search, event management, payment verification, reviews and MongoDB dashboard analytics. Uses Better Auth, MongoDB adapter, jose, Zod, Stripe and mongodb-memory-server-core.

Local API [Packages](http://127.0.0.1:4000/api/packages). [Live API](https://caterpro-server-chcs.onrender.com/api/packages) · [Live website](https://caterpro-client-teal.vercel.app) · [Client repository](https://github.com/AmiNuL-72/caterpro-client)

## Local development

Use Node 24 and npm ci. For a new checkout only, copy .env.example to .env and set BETTER_AUTH_SECRET to a random value generated with `openssl rand -hex 32`. Run npm start. Without MONGODB_URI development uses a persistent local MongoDB and writes random account credentials to .env.demo. Keep both files private.

Run npm test for offline checks. With the seeded server running, npm run smoke creates test records including a new customer and bookings. Use only with disposable local demo data.

## Hosting

Use a Node host with NODE_ENV=production, a private MONGODB_URI, BETTER_AUTH_SECRET and ORIGIN set to the public Next.js origin without trailing slash. Database name is caterpro. Set API_URL on the Next.js host to this API origin. Verify /api/packages through the site and refresh a signed-in dashboard.

Production does not seed accounts. Register the owner first and verify the account identity. In MongoDB Compass edit that owner's document in caterpro.user and set role to admin. Sign in again, create categories and approve a registered manager who can publish packages.

- Google needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Register the public site origin followed by /api/auth/callback/google as the redirect URI.
- Stripe needs STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. Configure the API host's /api/webhook for checkout.session.completed, checkout.session.expired, checkout.session.async_payment_failed and charge.refunded. Verify BDT support and amount limits for your account. Test checkout, webhook retries and full refunds in test mode before launch.
- Set GEMINI_API_KEY and optionally GEMINI_MODEL for chat. Only send non-sensitive event preferences. Add hosting rate limits and spending controls before making chat public.

Payment history retains failed checkout sessions when retried and displays the current transaction per booking. An expired checkout becomes Failed. Individual declined card attempts and partial refunds are not separately recorded.

Run `npm run check:submission` to check the production settings and Stripe test key format without printing secret values. It does not contact providers.

Contact and partnership requests appear in the administrator inbox. Administrators can pause active bookings for review and release them with a reason. Pausing never changes payments. The assistant filters published packages by minimum group size, total budget and per-person limits before and after model selection.

### Customer documents and notifications

Customers can save available packages to their account and download their own approved fixed-price booking PDFs. Managers can browse their monthly schedule. Booking submission, confirmation and verified payment trigger Resend notifications. Set RESEND_API_KEY, RESEND_FROM and ORIGIN in the server environment. For onboarding@resend.dev set RESEND_TEST_TO to the Resend account address. Other recipients are skipped. For general delivery use a verified sender domain and clear RESEND_TEST_TO. Delivery retries are best effort and do not block booking or checkout.
