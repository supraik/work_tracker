# Work Tracker — Hours & Earnings

A clean, mobile-first web app designed for individuals with flexible/hourly shifts and multi-day fixed-hour events. Built to replace manual WhatsApp notes and handwritten timesheets with 1-tap clocking, automatic pay calculation, monthly PDF/Excel timesheet exports, and interactive analytics.

Persists all data in a cloud Postgres database (Supabase) and is **100% free** to host on Vercel.

---

## 🌟 Key Features

1. **1-Tap Clock In & Clock Out**:
   - Live running timer while shift is open.
   - Quick break chips (0, 15, 30, 45, 60m, custom).
   - Overnight shift handling (e.g. 21:00 → 02:00 = 5.00 hrs) with `(+1)` next-day indicators.
   - Forgot-to-clock-out warning banner.
2. **Multi-Day Events**:
   - Create events spanning 1 to $N$ days with fixed hours per day.
   - Auto-creates individual daily records in a single atomic transaction.
   - Ability to override specific days or edit the event range.
3. **Monthly Report & Exports**:
   - Preview matching PDF output exactly.
   - **Share PDF** via Web Share API directly to WhatsApp or Email on mobile.
   - **Download PDF** with repeating header, signature block, and page numbering.
   - **Download Excel (.xlsx)** with native Excel `SUM()` formulas and formatted numbers.
   - **Mark as Sent** status tracking with "Changed since sent" alert badge.
   - Toggle to show/hide earnings.
4. **Visual Analytics Dashboard**:
   - Monthly stat cards with previous-month percentage comparison.
   - Daily stacked bar chart (Shifts vs Events).
   - 12-month earnings/hours trend line chart with interactive jump-to-month.
5. **Private & Secure**:
   - Supabase Auth with email + password. No emails are sent, so there are no rate limits or templates, and it works inside the installed PWA. The user can change their password in Settings.
   - Row Level Security (RLS) on all tables.
   - Public signups disabled; the owner creates the account in the Supabase dashboard.
   - Export full data backup (CSV with BOM) anytime from Settings.

---

## 🛠 Tech Stack

- **Frontend**: Vite + React 18 (TypeScript strict mode)
- **Styling**: Tailwind CSS (mobile-first, system dark mode support)
- **Routing**: React Router v6
- **Database & Auth**: Supabase (PostgreSQL with triggers & RLS)
- **Charts**: Recharts (code-split)
- **Exports**: `jspdf` + `jspdf-autotable`, `exceljs`
- **Time Zone**: `date-fns` + `date-fns-tz` locked to `Asia/Kolkata` (IST)
- **PWA**: `vite-plugin-pwa` (installable to home screen)
- **Hosting**: Vercel (Hobby plan, ₹0/month)

---

## 🚀 Setup & Deployment Guide (100% Free)

### Step 1: Create Supabase Project (Database)
1. Go to [supabase.com](https://supabase.com) and create a free account.
2. Click **New project**:
   - **Name**: `work-tracker`
   - **Region**: `Mumbai (ap-south-1)` (lowest latency in India).
   - Save your database password.
3. Once created, click **SQL Editor** from the left sidebar:
   - Copy the contents of `supabase/schema.sql` from this repository.
   - Paste into the SQL editor and click **Run**.
4. Configure Authentication:
   - Go to **Authentication** → **Providers** → **Email**: Ensure it is enabled.
   - Go to **Authentication** → **Users** → **Add user** → **Create new user**: enter the email and a password, and tick **Auto Confirm User**. Share the password with the user; they can change it in Settings.
   - Go to **Authentication** → **Sign In / Providers**: Turn **OFF** "Allow new users to sign up" (ensures the app is 100% private).
   - Forgot password: open the user in **Authentication** → **Users** and set a new password.
5. Copy API credentials:
   - Go to **Project Settings** (gear icon) → **API**.
   - Copy the **Project URL** and the **anon public key**.

### Step 2: Deploy to Vercel (Website Hosting)
1. Push this project to your GitHub account (make sure `.env` is **not** committed).
2. Go to [vercel.com](https://vercel.com) and sign in with GitHub.
3. Click **Add New...** → **Project** and import your repository.
4. Set Framework Preset to **Vite**.
5. Expand **Environment Variables** and add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon public key
6. Click **Deploy**.
   - Vercel will build and launch your site in ~1 minute with a live URL (e.g. `https://work-tracker-xyz.vercel.app`).
7. Update Supabase Site URL:
   - In Supabase dashboard: **Authentication** → **URL Configuration** → Set **Site URL** to your Vercel URL.

---

## 📱 How to Install on Phone ("Add to Home Screen")

### On iPhone (Safari):
1. Open your Vercel URL in **Safari**.
2. Tap the **Share** button (box with an arrow pointing up at the bottom).
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**. An icon called "Hours" will appear on your phone home screen!

### On Android (Chrome):
1. Open your Vercel URL in **Chrome**.
2. Tap the **three dots menu (⋮)** in the top right.
3. Tap **Install app** or **Add to Home screen**.
4. Confirm by tapping **Install**.

---

## 💡 Important Free-Tier Notes

1. **Supabase Inactivity Pause**:
   - Supabase free projects pause after ~7 days of zero activity. Because the user clocks in/out regularly, this rarely happens. If paused, log into `supabase.com` and click **Resume project** (all data is preserved).
2. **Backups**:
   - Free Supabase projects do not have automated point-in-time recovery.
   - We built an **Export All Data (CSV)** button in the **Settings** screen. It is recommended she downloads this once a month after sending her report.

---

## 💻 Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your Supabase URL and anon key

# 3. Start local development server
npm run dev

# 4. Run test suite
npm test

# 5. Build for production
npm run build
```
