# Work Tracker — Hours & Earnings

[![React](https://img.shields.io/badge/React-18.3-61dafb?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38bdf8?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ecf8e?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Deployed-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)
[![Vitest](https://img.shields.io/badge/Vitest-43_Tests_Passed-6e9f18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)
[![PWA](https://img.shields.io/badge/PWA-Installable-blueviolet?style=flat-square&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

A modern, mobile-first Progressive Web Application (PWA) designed for freelancers and hourly professionals with irregular schedules and multi-day fixed-hour events. Built to eliminate manual WhatsApp notes and spreadsheet calculations with one-tap shift clocking, automated pay calculations, PDF/Excel timesheet exports, and interactive earnings analytics.

---

## 📋 Table of Contents
- [Architecture & Tech Stack](#-architecture--tech-stack)
- [Key Features](#-key-features)
- [Database Schema & Security](#-database-schema--security)
- [Quick Start & Local Setup](#-quick-start--local-setup)
- [Deployment Guide (100% Free)](#-deployment-guide-100-free)
- [Installing on Mobile (PWA)](#-installing-on-mobile-pwa)
- [Testing & Quality Assurance](#-testing--quality-assurance)

---

## 🏗 Architecture & Tech Stack

```mermaid
flowchart TD
    subgraph Client ["Client Device (Mobile / Desktop)"]
        UI["React 18 PWA (Tailwind CSS)"]
        ServiceWorker["Service Worker (Precached App Shell)"]
    end

    subgraph Hosting ["Vercel Edge Network"]
        SPA["Vite SPA Static Assets (Global CDN)"]
    end

    subgraph CloudDB ["Supabase Cloud (Mumbai ap-south-1)"]
        Auth["Supabase Auth (Email OTP / Session)"]
        Postgres["PostgreSQL Database"]
        Triggers["Database Triggers & RLS Policies"]
    end

    Client -->|Loads via HTTPS| SPA
    Client <-->|Session & Data Queries| Auth
    Client <-->|Real-Time CRUD Operations| Postgres
    Postgres --- Triggers
```

| Layer | Technology | Purpose |
|---|---|---|
| **Build & Tooling** | Vite | Ultra-fast HMR and optimized production bundling |
| **Frontend UI** | React 18, TypeScript (Strict) | Component architecture with strict typing |
| **Styling** | Tailwind CSS | Mobile-first responsive layout with system dark mode |
| **Routing** | React Router v6 | Client-side routing with lazy route splitting |
| **Data & Auth** | Supabase (`@supabase/supabase-js`) | PostgreSQL with triggers, RPC functions, and Row-Level Security |
| **Date & Time Engine** | `date-fns` & `date-fns-tz` | Reliable timezone conversion strictly bound to `Asia/Kolkata` (IST) |
| **PDF Generation** | `jspdf` & `jspdf-autotable` | Client-side printable timesheet documents |
| **Excel Generation** | `exceljs` | Native spreadsheets with dynamic `SUM()` formulas |
| **Visual Analytics** | Recharts | Interactive stacked bar charts and trend lines |
| **Unit Testing** | Vitest | Comprehensive test suite for all calculation logic |

---

## ✨ Key Features

### 1. One-Tap Shift Management
- **Clock In & Clock Out**: One tap starts an open shift with a live running timer; clocking out presents quick-select break chips (`0m`, `15m`, `30m`, `45m`, `60m`, or custom).
- **Overnight Shift Handling**: Shifts crossing midnight (e.g., `21:00` → `02:00`) automatically compute to `5.00 hrs` and append `(+1)` indicators without date confusion.
- **Forgot-to-Clock-Out Alert**: Flags running shifts started on prior calendar days so timesheets remain accurate.
- **Overlap Prevention**: Warns if a new shift collides with existing recorded hours on that date.

### 2. Multi-Day Event Logging
- **Atomic Event Generation**: Create events spanning 1 to $N$ days with fixed daily hours and custom stipends via PostgreSQL stored procedures.
- **Day-Level Overrides**: Manually adjust specific days within a multi-day event while preserving event associations.

### 3. Employer-Ready Monthly Reports
- **On-Screen Table Preview**: Exact visual match of printable document outputs.
- **Share to WhatsApp / Mobile**: Seamlessly share monthly PDF reports directly into messaging apps using the Web Share API.
- **Formal PDF Export**: A4 formatted document with repeating headers, page numbers (`Page X of Y`), signature lines, and configurable rate breakdowns.
- **Dynamic Excel (.xlsx) Export**: Real numbers and native Excel `SUM()` formulas (no hardcoded totals).
- **Audit & Status Tracking**: "Mark as Sent" status with alert badges if historical entries are modified after dispatch.

### 4. Visual Analytics Dashboard
- **Monthly Metric Cards**: Total hours worked, gross earnings, days active, and average hours per working day.
- **Month-over-Month Comparison**: Real-time percentage delta indicators (`▲ 12% vs Oct`).
- **Workload Breakdown**: Stacked visualization of regular shift hours vs. event assignments.
- **12-Month Interactive Trend Line**: Tap any historical month to jump directly into its records.

---

## 🔒 Database Schema & Security

The database enforces business rules and access boundaries natively within PostgreSQL:

- **Row Level Security (RLS)**: Enforced across `settings`, `events`, `entries`, and `reports` (`auth.uid() = user_id`).
- **Atomic Calculations**: Postgres trigger `compute_entry()` automatically calculates net minutes, breaks, rounding, and amounts on insert/update.
- **Private Access**: Public self-registration is disabled. Only pre-authorized invited emails can request authentication tokens.

---

## 🚀 Quick Start & Local Setup

### Prerequisites
- Node.js (v18 or higher)
- npm or pnpm

### Installation
```bash
# 1. Clone repository
git clone https://github.com/supraik/work_tracker.git
cd work_tracker

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env with your Supabase credentials:
# VITE_SUPABASE_URL=https://your-project.supabase.co
# VITE_SUPABASE_ANON_KEY=your-anon-key

# 4. Start local development server
npm run dev

# 5. Run test suite
npm test
```

---

## 🌐 Deployment Guide (100% Free)

### Step 1: Initialize Database (Supabase)
1. Create a free project at [supabase.com](https://supabase.com) in region **South Asia (Mumbai) - `ap-south-1`**.
2. Open **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
3. Under **Authentication &rarr; Users**, click **Invite user** and enter your client's email address.
4. Under **Authentication &rarr; Settings**, turn **OFF** *"Allow new users to sign up"*.
5. Under **Project Settings &rarr; API**, copy your **Project URL** and **`anon` `public` key**.

### Step 2: Deploy Frontend (Vercel)
1. Sign in to [vercel.com](https://vercel.com) with GitHub.
2. Click **Add New... &rarr; Project** and import the `work_tracker` repository.
3. Under **Environment Variables**, supply:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Click **Deploy**. Vercel will build and assign an SSL-secured production URL (`https://<project-name>.vercel.app`).
5. In your Supabase dashboard (**Authentication &rarr; URL Configuration**), set **Site URL** to your live Vercel URL.

---

## 📱 Installing on Mobile (PWA)

This application is built as a progressive web app and installs directly to mobile home screens without app store downloads:

### iOS (Safari)
1. Open your live Vercel URL in **Safari**.
2. Tap the **Share** button (square icon with upward arrow).
3. Select **Add to Home Screen**, then tap **Add**.

### Android (Chrome)
1. Open your live Vercel URL in **Google Chrome**.
2. Tap the **Menu (⋮)** in the upper right corner.
3. Tap **Install app** (or **Add to Home Screen**), then confirm **Install**.

---

## 🧪 Testing & Quality Assurance

Automated unit tests validate calculations, edge cases, and exports using Vitest:

```bash
npm test
```

```
 Test Files  6 passed (6)
      Tests  43 passed (43)
```

- `src/tests/calc.test.ts` — Standard shifts, midnight crossings, break subtractions, rounding rules (5, 10, 15, 30 min).
- `src/tests/events.test.ts` — Multi-day calculations, single-day events, date series generation, 61-day limits, override preservation.
- `src/tests/overlap.test.ts` — Sequential shifts, back-to-back touches, and collision warnings for day/night shifts.
- `src/tests/export.test.ts` — PDF blob formatting, Excel formula validation, and CSV BOM backup generation.
- `src/tests/dashboard.test.ts` — Metric aggregation, percentage changes, and workload splits.
- `src/tests/time.test.ts` — Month boundaries across leap years, IST timezone conversion, and Indian currency grouping.

---

## 📄 License
This project is private and proprietary. All rights reserved.
