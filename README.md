# 🏔 Chimgan Skyway — Digital Ecosystem for Mountain Resorts & Ropeways

> **Unified smart ticketing, GPS-monitored ski rental marketplace, 3,309 m live alpine telemetry, and transparent 93% / 7% split-payment platform built for Chimgan Resort (Bostanliq, Tashkent Region, Uzbekistan).**

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=070b14)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-3ECF8E?logo=supabase&logoColor=070b14)](https://supabase.com/)

---

## 🎯 Problem & Vision

Visitors traveling to alpine resorts like **Chimgan (3,309 m)** often face physical ticket-desk queues, fragmented equipment rentals with theft/loss risk, unpredictable high-altitude weather, and opaque cash accounting across resort operators and local vendors.

**Chimgan Skyway** solves this with one unified, multilingual (**UZ / EN / RU**) digital ecosystem:
1. **Queue-Free QR Ticketing:** Capacity-aware time-slot booking directly tied to real Gondola **C1** hourly throughput (**2,009.2 pax/h**).
2. **GPS-Tracked Ski & Gear Rental Marketplace:** Admin-vetted local rental vendors with geolocation safety tracking for rented skis, snowboards, winter kits, and instructors.
3. **Live Mountain Telemetry (1,686 m → 3,309 m):** Real-time 1-minute peak & base-station weather sync plus a 7-day forecast with an automated *"Best Day to Visit"* recommendation.
4. **Transparent 93% / 7% Split-Payment & Turnstile Control:** Strict `pending → paid → used` QR lifecycle backed by PostgreSQL triggers, Row-Level Security (RLS), and sub-second gate QR scanning.

---

## ✨ Core Features

### 1. Dynamic QR Ticketing & Capacity-Based Slot Engine
- **Real Ropeway Capacity Modeling:** Hourly slot inventory calculated dynamically against Gondola **C1** capacity (**2,009.2 passengers/hour**, 60 ten-seat cabins, 2,882 m line, 858 m vertical climb, ≈ 8 min ride) — automatically displaying *"Sold Out"* when a slot reaches capacity.
- **Boarding Pass UX (`TicketCard`):** Perforated alpine boarding-pass layout with inline QR codes and one-click **branded PNG boarding pass download** (`680×900`).
- **Strict Security Lock:** Turnstile QR codes remain locked (`🔒`) while `status === 'pending'` and unlock strictly after confirmed payment (`status === 'paid'`).

### 2. GPS-Monitored Rental Marketplace & Smart Search
- **2-Column Mobile / 4-Column Desktop Grid:** Responsive catalog with `S / M / L / XL` size chips and category filters (*Skis, Snowboards, Apparel, Instructors*).
- **Multilingual Smart Search:** Typo-tolerant fuzzy search supporting Cyrillic/Latin transliteration, keyboard-layout correction (`ЙЦУКЕН ↔ QWERTY`), and 150 ms debounced autocomplete.
- **Rental Geolocation Safety:** Integrated browser Geolocation API updates active order coordinates (`customer_lat`, `customer_lng`) directly to Supabase for mountain safety.
- **Vendor SaaS Portal:** Approved rental shops manage inventory and orders under a **$3.98/month** subscription model after Admin verification.

### 3. Live Alpine Weather & Resort Showcase (3,309 m)
- **Dual-Elevation Live Weather (`Open-Meteo`):** Simultaneous real-time metrics for the Peak (**3,309 m**), Lower Station **G1** (**1,686 m**), and **Tashkent** every 60 seconds.
- **7-Day Comfort Scoring:** Automated *"Best Day"* badge evaluating temperature, wind speed, and precipitation probability.
- **Engineering-Backed Resort Specs:** Verified technical profile covering **Gondola C1**, **Chairlifts C7 & C8**, **Funcoaster (Alpine Rail Coaster)**, **Zipline #2**, **Summer Tubing**, **Automated Snowmaking**, and the **G1 Observation Deck**.
- **Peak Restaurant Preview:** Multilingual dining gallery and summit guide (`1,686 m – 3,309 m`).

### 4. 93% / 7% Split-Payment Architecture & PostgreSQL Security
- **Multi-Gateway Adapter (`src/lib/payments.ts`):** Supports **Click**, **Payme** (tiyin-accurate checkout URLs), **Uzcard / Humo**, **Visa / Mastercard**, and **Cash Desk** with instant **Sandbox → Live** switching via `.env.local`.
- **Authoritative Server-Side Split (`supabase/schema.sql`):** PostgreSQL `BEFORE INSERT OR UPDATE` trigger (`validate_order_payload()`) enforces:
  - `gross_amount` (**100%**)
  - `partner_net_uzs` (**93%** to ropeway / rental partner)
  - `platform_fee_uzs` (**7%** platform commission)
- **Atomic Turnstile & Payment RPCs:** `confirm_order_payment()` and `verify_and_consume_ticket()` use `UPDATE ... WHERE status = ... RETURNING` to prevent double-spending or QR ticket reuse.
- **Defense-in-Depth:** Supabase RLS policies + `SECURITY DEFINER` role checks (`is_admin()`, `is_active_vendor()`), input sanitization (`src/lib/validation.ts`), rate limiting, and zero hardcoded production secrets.

---

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4 |
| **Typography & UI** | Plus Jakarta Sans, Space Grotesk, JetBrains Mono (Ice `#62d6f5` & Midnight `#070b14` glass theme) |
| **Backend & Auth** | Supabase (PostgreSQL, Row-Level Security, Custom SMTP OTP, Google & LinkedIn OAuth) |
| **Weather Telemetry** | Open-Meteo Forecast API (60-second refresh + `localStorage` fallback cache) |
| **Payments & QR** | Click / Payme checkout builders, Canvas-rendered PNG tickets via `qrcode` |

---

## 🚀 Local Setup

### 1. Clone & Install
```bash
git clone https://github.com/<your-username>/chimgan-skyway.git
cd chimgan-skyway
npm install
```

### 2. Configure Environment Variables
Copy the example environment file and insert your Supabase credentials:
```bash
cp .env.example .env.local
```
Update `.env.local`:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```
*(Optional payment merchant keys `VITE_CLICK_SERVICE_ID`, `VITE_PAYME_MERCHANT_ID`, and `VITE_STRIPE_PUBLIC_KEY` default cleanly to Sandbox mode when omitted.)*

### 3. Initialize Database Schema
Run [`supabase/schema.sql`](supabase/schema.sql) inside your Supabase **SQL Editor** to provision tables (`profiles`, `ticket_types`, `rental_items`, `orders`, `vendor_payments`), composite indexes, split-payment triggers, RLS policies, and atomic RPC functions.

### 4. Run Development Server & Build
```bash
npm run dev
npm run build
```

---

## 👤 Founder

**Azizbek Bayturganov** — 16-year-old Cybersecurity student (Ustudy IT Academy: pentesting, Linux, network security) & full-stack startup builder from Bostanliq District (Chimgan), Tashkent Region, Uzbekistan.

---

*Built with security, real mountain engineering data, and scale in mind for Uzbekistan's alpine tourism ecosystem.*
