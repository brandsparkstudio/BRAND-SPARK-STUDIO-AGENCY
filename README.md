# Brand Spark Studio — Website & Lead Backend

Static website in plain HTML, CSS, and vanilla JavaScript paired with **Netlify Functions** (Node 18+, native `fetch`), **Supabase** lead storage, **Resend** email alerts, and a password-protected private lead dashboard at `/admin.html`.

---

## Project Structure

- `index.html`, `style.css`, `script.js` — Main agency landing page & consultation form
- `admin.html`, `admin.js` — Private lead management dashboard (`noindex`)
- `netlify/functions/submit-lead.js` — Validates consultation enquiries, filters honeypot/rate limits, saves to Supabase, and emails `Brandsparkstudiovnb@gmail.com` via Resend
- `netlify/functions/get-leads.js` — Password-protected endpoint returning leads newest-first
- `netlify/functions/update-lead.js` — Password-protected endpoint updating lead status (`New`, `Contacted`, `Won`, `Lost`)
- `netlify.toml` — Netlify build, functions, and security/noindex headers
- `.env.example` — Environment variable template

---

## Step 1: Set Up Supabase (`leads` Table)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard and run:

```sql
create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  business text default '',
  service text not null,
  budget text default '',
  message text default '',
  status text not null default 'New' check (status in ('New', 'Contacted', 'Won', 'Lost'))
);

-- Enable Row Level Security with no public policies so only the server-side
-- service role key (inside Netlify Functions) can read or write leads.
alter table public.leads enable row level security;
```

3. Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role secret key** → `SUPABASE_SERVICE_KEY` (keep this private; never use it in frontend JS).

---

## Step 2: Set Up Resend Email Notifications

1. Create a free account at [resend.com](https://resend.com).
2. Generate an API key → `RESEND_API_KEY`.
3. By default, `submit-lead.js` sends emails from `Brand Spark Studio <onboarding@resend.dev>` to `Brandsparkstudiovnb@gmail.com`.
   - For production delivery with your own domain, verify your domain in Resend and set `RESEND_FROM_EMAIL` (for example `Brand Spark Studio <hello@yourdomain.com>`).
   - Note: If Resend fails temporarily, lead submissions still succeed as long as the Supabase insert succeeds.

---

## Step 3: Push to GitHub

1. Create a new empty repository on [github.com/new](https://github.com/new) (for example `brand-spark-studio`).
2. Download or open the project folder locally, confirm `.gitignore` is present (so `.env` and `node_modules/` are never committed), and push it to GitHub:

```bash
git init
git add .
git commit -m "Initial commit: Brand Spark Studio website and lead backend"
git branch -M main
git remote add origin https://github.com/<your-username>/brand-spark-studio.git
git push -u origin main
```

> **Note on GitHub Pages vs. Netlify:** GitHub hosts your repository code, and **Netlify** deploys the live site together with the serverless functions (`submit-lead`, `get-leads`, `update-lead`) and secret environment variables. Static-only GitHub Pages cannot execute `netlify/functions/*` or store `SUPABASE_SERVICE_KEY` / `RESEND_API_KEY` / `ADMIN_PASSWORD`.

---

## Step 4: Deploy & Configure Environment Variables on Netlify

1. Log in to [app.netlify.com](https://app.netlify.com) → **Add new site → Import an existing project** → connect your GitHub repository.
2. Netlify will automatically read `netlify.toml` (`npm run build`, publish `dist`, functions `netlify/functions`).
3. Before or right after deploying, go to **Site configuration → Environment variables** and add:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Your Supabase Project URL (`https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_KEY` | Your Supabase `service_role` key |
| `RESEND_API_KEY` | Your Resend API key (`re_...`) |
| `ADMIN_PASSWORD` | A strong private password for `/admin.html` |
| `RESEND_FROM_EMAIL` | *(Optional)* Verified sender address if using a custom domain |

4. Trigger a **Deploy site** (or **Clear cache and deploy site**) so the functions pick up your new environment variables.

---

## Using the Private Lead Dashboard

1. Open `https://your-site.netlify.app/admin.html` (or `/admin`).
2. Enter your `ADMIN_PASSWORD` to unlock the dashboard.
3. From the dashboard you can:
   - View leads sorted newest-first
   - Search by name, phone, business, or message
   - Filter by status (`New`, `Contacted`, `Won`, `Lost`) or service
   - Update lead status inline
   - Open a one-tap WhatsApp chat with any lead
   - Export the current filtered view to CSV
