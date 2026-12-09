# Ucolor

A web app that detects skin tone and works out your personal colors. Everything runs in the browser: the photo never goes to a server.

## Run

```
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

The camera needs HTTPS, or `localhost`.

## Accounts (Phase 3, optional)

Without Supabase keys the app runs in guest-only mode. Product recommendations then use the sample catalog in `src/data/catalog.json`.

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL Editor, run `supabase/migrations/0001_init.sql`, `0002_grants.sql`, then `supabase/seed.sql`.
3. Copy `.env.example` to `.env.local` and fill in the URL and anon key.
4. **Authentication → Email Templates → Magic Link**: add `{{ .Token }}` to the template so the email includes a 6-digit code. The magic link keeps working alongside it.
5. **Authentication → URL Configuration**: add `https://YOUR-DOMAIN/account` and `https://YOUR-DOMAIN/analyze` (plus the same two on `http://localhost:3000`) to Redirect URLs.

### Gmail sign-in and emailed results

Main flow: sign in with Google → photo → 18 questions → the palette arrives in the user's Gmail. Users can still choose to continue without signing in, but then nothing is emailed.

1. **Google Cloud Console → APIs & Services → Credentials**: create an *OAuth client ID* of type Web application.
   - Authorized redirect URI: `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
   - Fill in the OAuth consent screen with the app name, logo and privacy link.
2. **Supabase → Authentication → Providers → Google**: enable it and paste in the client ID and secret.
3. **Email**: create an API key at [resend.com](https://resend.com) and verify your domain. Then set `RESEND_API_KEY`, `EMAIL_FROM` and `NEXT_PUBLIC_SITE_URL` in `.env.local` (or your host's environment variables).

The email is always sent only to the verified address of the signed-in account. The request carries just the season and color codes, never the photo. Each user can send at most 5 emails per hour.

What gets stored: the season, the skin color code and numeric traits, starred colors, and wardrobe colors. The photo is **never** stored. History is saved only after the user ticks the consent box (enforced by an RLS policy too).

The product catalog lives in the `products` table. Edit `src/data/catalog.json`, then run `node scripts/make-seed.mjs` to regenerate `seed.sql`. Each product with a `url` gets a "Дэлгүүрт үзэх" (view in store) link.

## Structure

- `src/lib/analyze.ts`: white balance → skin regions → K-Means → traits
- `src/lib/classify.ts`: 12-season classification (thresholds still need calibrating)
- `src/lib/match.ts`: ΔE2000 product and wardrobe matching
- `src/lib/account.ts`: Supabase auth and data

## Health check (in Supabase)

`supabase/migrations/0003_site_health.sql` checks the site every 5 minutes using pg_cron and pg_net.

- **Where to look:** Supabase → Table Editor → `site_health`. Each row records `healthy`, `database_ok`, `auth_ok`, `email_ok` and `error`, and the last 14 days are kept.
- **Turning it on:** checks start only once the site is deployed and you set its public URL:
  `update public.site_config set value = 'https://your-domain.com' where key = 'site_url';`
- **How it works:** the site's `/api/health` endpoint returns HTTP 200 when everything is fine and 503 when something is wrong.

## Payments (QPay) and legal pages

The analysis stays free. When `NEXT_PUBLIC_BOOK_PRICE_MNT` is set, the 11-page PDF color book becomes a paid product, bought with QPay. Without it, the book is free as before.

**Setup**

1. Run `supabase/migrations/0004_payments.sql` (tables `orders`, `order_events`, `support_requests`).
2. Fill in the payment and business variables from `.env.example` in your host's environment. `SUPABASE_SERVICE_ROLE_KEY` and `QPAY_*` (client_id → `QPAY_CLIENT_ID`, client_secret → `QPAY_CLIENT_SECRET`) are server-only: never give them a `NEXT_PUBLIC_` prefix.
3. Put QPay's official logo (from their brand guide) at `public/qpay-logo.svg`. Until then a text label is shown.
4. Test with QPay's sandbox (`QPAY_BASE_URL` default), then switch to `https://merchant.qpay.mn/v2`.
5. `NEXT_PUBLIC_SITE_URL` must be the public HTTPS address: QPay calls `<site>/api/pay/callback`.

**How a purchase works**

1. The user signs in and ticks the terms / refund / privacy box. `POST /api/pay/create` creates an order and a QPay invoice. The price comes from the server.
2. The user scans the QR code or opens their bank app.
3. A payment is accepted only after the server asks QPay's `/payment/check`. The callback (QPay always gets `200 SUCCESS`) triggers that check. The browser only polls our own database; QPay is asked directly only when the buyer presses "Төлсөн", at most once per 20 s per order, because QPay forbids polling `/payment/check` on a timer. A conditional update marks the order paid exactly once.
4. The PDF and a receipt (order no., amount, date, merchant) are emailed. The user can also download it right away and later from «Миний профайл».
5. Every step is logged in `order_events`: created, invoice, callback, paid, overpaid, emailed, downloaded and so on. This is the delivery proof for disputes. Orders are kept when a user deletes their account.

The same user and season reuses the open invoice, and an already paid book is never invoiced again, which prevents double payments. An `overpaid` event flags orders that need a refund.

**Daily operations (Supabase Table Editor)**

- New complaints and refund requests: `support_requests` where `status = 'new'`. Each one is also emailed to `NEXT_PUBLIC_SUPPORT_EMAIL`.
- Orders to refund: `order_events` where `type = 'overpaid'`.
- e-barimt: set `QPAY_EBARIMT=true` to issue one through QPay after each payment. Results are logged as `ebarimt` / `ebarimt_failed` events.
- Refund: QPay's refund API works only for card payments. Bank-app (P2P) payments are returned by a bank transfer. Return the money that way or in the QPay merchant portal. Then set the order to `status = 'refunded'`, `refunded_at = now()` and fill in `refund_note`, and add an `order_events` row with `type = 'refunded'`.

Legal pages: `/terms`, `/privacy`, `/refund`, `/contact`. Business details come from `src/lib/business.ts` / `NEXT_PUBLIC_BUSINESS_*`.
