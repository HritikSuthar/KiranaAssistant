# Kirana Saathi

A mobile-first web app for small Indian kirana shop owners — built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, and **Supabase (Postgres + Auth + Row Level Security)**, targeting **Vercel**.

---

## Local Setup Guide

### 1. Prerequisites
- Node.js 20+ and npm
- A [Supabase](https://supabase.com) account and project

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.local.example` to `.env.local`:

```bash
cp .env.local.example .env.local
```

Fill in your Supabase values from **Supabase Dashboard → Project Settings → API**:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
# Or legacy anon key:
# NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> **Security note:** Never commit `.env.local` or hardcode keys in source files.

### 4. Apply Database Schema & RLS Migrations
Run the SQL migrations in order from `supabase/migrations/`:

1. `supabase/migrations/0001_initial_schema.sql` — Creates the 6 core tables (`shops`, `products`, `customers`, `sales`, `sale_items`, `ledger_entries`), triggers, indexes, and strict Row Level Security (RLS) policies scoped to each authenticated shop owner.
2. `supabase/migrations/0002_billing_rpc.sql` — Creates `public.create_sale_with_stock_update` to atomically record a sale, insert `sale_items`, deduct `products.stock_qty`, and add an Udhaar `ledger_entries` row when needed.
3. `supabase/migrations/0003_udhaar_whatsapp.sql` — Adds unguessable `sales.public_token`, normalises customer phones to `+91XXXXXXXXXX`, creates `message_log` with RLS, updates `create_sale_with_stock_update` to return `public_token`, and adds the isolated `public.get_public_bill_by_token` RPC for `/b/[token]`.

- **Option A (Supabase Dashboard):** Open **SQL Editor → New Query**, run `0001_initial_schema.sql`, then `0002_billing_rpc.sql`, then `0003_udhaar_whatsapp.sql`.
- **Option B (Supabase CLI):**
  ```bash
  supabase link --project-ref your-project-ref
  supabase db push
  ```

### 5. Configure Supabase Authentication (Email + Google)
In **Supabase Dashboard → Authentication**:

1. **URL Configuration:**
   - **Site URL:** `http://localhost:3000` (update to your Vercel URL in production)
   - **Redirect URLs:** add:
     - `http://localhost:3000/auth/callback`
     - `https://your-vercel-domain.vercel.app/auth/callback`
2. **Providers → Email:**
   - Ensure **Email** provider is enabled.
3. **Providers → Google:**
   - Enable **Google** provider.
   - Add your Google OAuth **Client ID** and **Client Secret** from Google Cloud Console.
   - In Google Cloud Console OAuth credentials, add Supabase's callback URL (`https://<your-project-ref>.supabase.co/auth/v1/callback`) as an authorized redirect URI.

### 6. Run Locally
```bash
npm run dev
```
Open `http://localhost:3000` on your browser (or mobile device on the same network).

---

## Vercel Deployment Checklist

Before and right after deploying to **Vercel**:

1. **Database Migrations**
   - Confirm `0001_initial_schema.sql`, `0002_billing_rpc.sql`, and `0003_udhaar_whatsapp.sql` have all been executed on your production Supabase project.
   - Verify RLS is enabled on all 7 tables (`shops`, `products`, `customers`, `sales`, `sale_items`, `ledger_entries`, `message_log`).

2. **Vercel Project & Environment Variables**
   - Import the repository into Vercel (Framework Preset: **Next.js**).
   - Add Environment Variables (for Production & Preview):
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
     - `NEXT_PUBLIC_APP_URL` (e.g. `https://kiranasaathi.vercel.app`, used by `sitemap.xml`, `robots.txt`, and OpenGraph metadata)

3. **Supabase Auth Redirect URLs**
   - In **Supabase Dashboard → Authentication → URL Configuration**, set **Site URL** to your production Vercel URL (`https://your-domain.vercel.app`).
   - Add `https://your-domain.vercel.app/auth/callback` (and `https://*-your-team.vercel.app/auth/callback` if testing previews) to **Redirect URLs**.
   - If using Google OAuth, ensure your Google Cloud OAuth consent screen is published (or test users are added) and authorized JavaScript origins include your production URL if needed.

4. **Pre-Launch Verification**
   - Run locally: `npm run typecheck`, `npm run lint`, and `npm run build`.
   - Test Email + Google sign-in and `/onboarding` shop creation.
   - Add a product in `/app/inventory`, complete both a Cash and an Udhaar bill in `/app/bill`, verify stock auto-deducted, and confirm `/b/[token]` loads cleanly in an incognito window without exposing customer or ledger data.
   - Test "Remind all", "Share PDF", and EN/HI toggle on a mobile device or Android Chrome, and verify "Add to Home Screen" / PWA installability.

---

## Project Structure
- `supabase/migrations/` — Database schema & RLS (`0001`), atomic billing RPC (`0002`), and public bill tokens / `+91` phone check / `message_log` (`0003`)
- `src/lib/` — Supabase clients, IST date helpers, INR formatting, phone normalisation, WhatsApp EN/HI templates, `sendWhatsApp()`, Udhaar balance helpers, PDF generation, `i18n/`, and `forecast/`
- `src/lib/forecast/` — Swappable per-product demand forecasting (`DemandForecastModel` interface + `movingAverageForecastModel`; swap `activeForecastModel` in `src/lib/forecast/index.ts` to upgrade the model)
- `src/app/` — Landing page (`/`), `/privacy`, `/terms`, `/login`, `/auth/callback`, `/onboarding`, `/b/[token]`, SEO (`robots.ts`, `sitemap.ts`), PWA (`manifest.ts`), and error boundaries
- `src/app/app/` — Authenticated shop shell (Dashboard, `/app/bill` Fast Billing, `/app/inventory` Inventory, `/app/udhaar` Udhaar Ledger & Remind All, `/app/reorder` Reorder Suggestions)
