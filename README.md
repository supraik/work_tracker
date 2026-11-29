# Work Tracker — Hours & Earnings

[![React](https://img.shields.io/badge/React-18.3-61dafb?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38bdf8?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ecf8e?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Deployed-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)
[![Vitest](https://img.shields.io/badge/Vitest-43_Tests_Passed-6e9f18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)
[![PWA](https://img.shields.io/badge/PWA-Installable-blueviolet?style=flat-square&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

A modern, mobile-first Progressive Web Application (PWA) designed for freelancers and hourly professionals with irregular schedules and multi-day fixed-hour events. Built to replace manual messaging notes and spreadsheet calculations with one-tap shift clocking, automated pay calculations, PDF/Excel timesheet exports, and interactive earnings analytics.

---

## Table of Contents
- [Architecture and Tech Stack](#architecture-and-tech-stack)
- [Key Features](#key-features)
- [Database Schema and Security](#database-schema-and-security)
- [Quick Start and Local Setup](#quick-start-and-local-setup)
- [Deployment Guide](#deployment-guide)
- [Installing on Mobile (PWA)](#installing-on-mobile-pwa)
- [Testing and Quality Assurance](#testing-and-quality-assurance)
- [License](#license)

---

## Architecture and Tech Stack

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
        Auth["Supabase Auth (Session / User Management)"]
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
| **Build & Tooling** | Vite | Fast HMR and optimized production bundling |
| **Frontend UI** | React 18, TypeScript (Strict) | Component architecture with strict typing |
| **Styling** | Tailwind CSS | Mobile-first responsive layout with system dark mode |
| **Routing** | React Router v6 | Client-side routing with lazy route splitting |
| **Data & Auth** | Supabase (`@supabase/supabase-js`) | PostgreSQL with triggers, RPC functions, and Row-Level Security |
| **Date & Time Engine** | `date-fns` & `date-fns-tz` | Reliable timezone conversion bound to `Asia/Kolkata` (IST) |
| **PDF Generation** | `jspdf` & `jspdf-autotable` | Client-side printable timesheet documents |
| **Excel Generation** | `exceljs` | Native spreadsheets with dynamic `SUM()` formulas |
| **Visual Analytics** | Recharts | Interactive stacked bar charts and trend lines |
| **Unit Testing** | Vitest | Comprehensive test suite for all calculation logic |

---

## Key Features

### 1. Shift Management
- **Clock In and Clock Out**: One tap starts an open shift with a live running timer. Clocking out provides configurable break deductions (0m, 15m, 30m, 45m, 60m, or custom).
- **Overnight Shift Calculations**: Shifts crossing midnight (for example, 21:00 to 02:00) automatically compute to 5.00 hours and append (+1) indicators without date confusion.
- **Unclosed Shift Detection**: Identifies and flags active shifts started on prior calendar days so records remain accurate.
- **Overlap Prevention**: Warns if a new shift collides with existing recorded hours on that date.

### 2. Multi-Day Event Logging
- **Atomic Event Generation**: Create events spanning 1 to N days with fixed daily hours and custom stipends via PostgreSQL stored procedures.
- **Day-Level Overrides**: Manually adjust specific days within a multi-day event while preserving parent event associations.

### 3. Monthly Reports and Timesheets
- **On-Screen Table Preview**: Matches printable document outputs.
- **Share to Messaging and Mobile**: Share monthly PDF reports directly into messaging applications using the Web Share API.
- **Formal PDF Export**: A4 formatted document with repeating headers, page numbers (Page X of Y), signature lines, and configurable rate breakdowns.
- **Dynamic Excel (.xlsx) Export**: Real numbers and native Excel SUM() formulas without hardcoded totals.
- **Audit and Status Tracking**: Sent status tracking with alert badges if historical entries are modified after dispatch.

### 4. Visual Analytics Dashboard
- **Monthly Metric Cards**: Total hours worked, gross earnings, days active, and average hours per working day.
- **Month-over-Month Comparison**: Real-time percentage delta indicators against the prior period.
- **Workload Breakdown**: Stacked visualization of regular shift hours versus event assignments.
- **12-Month Interactive Trend Line**: Direct navigation to historical monthly records by clicking data points.

---

## Database Schema and Security

The database enforces business rules and access boundaries natively within PostgreSQL:

- **Row Level Security (RLS)**: Enforced across `settings`, `events`, `entries`, and `reports` (`auth.uid() = user_id`).
- **Atomic Calculations**: Database trigger `compute_entry()` automatically calculates net minutes, breaks, rounding, and amounts on insert or update.
- **Private Access**: Public self-registration is disabled. Only pre-authorized invited emails can authenticate.

---

## Quick Start and Local Setup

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

## Deployment Guide

### Step 1: Initialize Database (Supabase)
1. Create a project at supabase.com in region `ap-south-1` (Mumbai).
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and execute.
3. Under **Authentication > Users**, invite the authorized user email.
4. Under **Authentication > Settings**, disable public signups.
5. Under **Project Settings > API**, copy the Project URL and anon public key.

### Step 2: Deploy Frontend (Vercel)
1. Sign in to vercel.com with GitHub.
2. Import the `work_tracker` repository.
3. In **Environment Variables**, supply:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy the application.
5. In Supabase (**Authentication > URL Configuration**), set **Site URL** to the live Vercel URL.

---

## Installing on Mobile (PWA)

This application is built as a progressive web app and installs directly to mobile home screens without store downloads:

### iOS (Safari)
1. Open the production URL in Safari.
2. Tap the Share button.
3. Select "Add to Home Screen", then tap "Add".

### Android (Chrome)
1. Open the production URL in Chrome.
2. Tap the browser menu.
3. Select "Install app" or "Add to Home Screen", then confirm.

---

## Testing and Quality Assurance

Automated unit tests validate calculations, edge cases, and exports using Vitest:

```bash
npm test
```

```
 Test Files  6 passed (6)
      Tests  43 passed (43)
```

- `src/tests/calc.test.ts`: Standard shifts, midnight crossings, break subtractions, rounding rules (5, 10, 15, 30 min).
- `src/tests/events.test.ts`: Multi-day calculations, single-day events, date series generation, 61-day limits, override preservation.
- `src/tests/overlap.test.ts`: Sequential shifts, back-to-back touches, and collision warnings for day/night shifts.
- `src/tests/export.test.ts`: PDF blob formatting, Excel formula validation, and CSV BOM backup generation.
- `src/tests/dashboard.test.ts`: Metric aggregation, percentage changes, and workload splits.
- `src/tests/time.test.ts`: Month boundaries across leap years, IST timezone conversion, and Indian currency grouping.

---

## License
Private and proprietary. All rights reserved.
