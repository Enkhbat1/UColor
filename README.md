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
