# Media Space

A Ghanaian billboard marketplace by **MindsEYE Cr8tive Limited** — advertisers search billboard inventory across Accra, Kumasi, Tema, Takoradi, and Cape Coast, compare spaces, book them, and pay securely. Billboard owners list their boards, set pricing, capture GPS locations, and get paid via Paystack.

## Features

- **Marketplace** — search/filter by city, area, board type, and price; compare up to 3 boards; real billboard photography
- **Owner accounts** — register, accept Terms & Owner Agreement, list boards (GH₵50 fee + commission via Paystack), manage bookings, configure payout subaccounts
- **Advertiser accounts** — send inquiries, request bookings with date selection, pay via Paystack
- **Commission model** — 15% platform commission auto-split on every rental via Paystack subaccounts; listing fee commission on publish
- **GPS locations** — owners capture exact board coordinates; advertisers see embedded maps + directions
- **Admin console** — platform stats, user management, board moderation, bookings, payments, revenue reporting
- **API docs** — OpenAPI spec + Swagger UI at `/api/docs`

## Tech stack

- **Frontend:** React 19, Vite, plain CSS
- **Backend:** Node.js, Express, Postgres (SQLite fallback for local dev)
- **Auth:** bcrypt + JWT
- **Payments:** Paystack (cards + MTN MoMo, Vodafone Cash, AirtelTGo; mock mode without keys)

## Getting started

```bash
npm install

# terminal 1 — API + DB on :4000
npm run server

# terminal 2 — frontend dev server on :5173
npm run dev
```

Production: `npm run build` then `node server/index.js` serves everything on `:4000`.

## Configuration

Copy `.env.example` to `.env`:

```env
PAYSTACK_SECRET_KEY=sk_test_xxx   # omit for mock payment mode
PUBLIC_URL=https://your-app-url
LISTING_FEE_GHS=50
LISTING_FEE_COMMISSION_PERCENT=10
COMMISSION_PERCENT=15
JWT_SECRET=long-random-string
DATABASE_URL=postgresql://user:pass@host/db?sslmode=require   # persistent Postgres (Neon/Supabase/Render)
```

Demo logins: `demo@mediaspace.gh / password123` (owner) · `advertiser@mediaspace.gh / advertiser123` · `admin@mediaspace.gh / admin123`

## Mobile app

A React Native (Expo) + TypeScript mobile client lives in [`apps/mobile`](apps/mobile) — see its README for setup, build and deployment instructions. It connects to the same API and preserves all backend functionality.

## API

- `GET /api/boards` — public listings (city/area/type/maxPrice/q/sort filters)
- `POST /api/auth/register|login`, `GET /api/auth/me`, `POST /api/auth/accept-terms`
- `GET/POST /api/boards`, `PATCH/DELETE /api/boards/:id` (owner)
- `GET/POST /api/bookings`, `PATCH /api/bookings/:id`, `POST /api/bookings/:id/pay`
- `POST /api/payments/initialize-listing`, `GET /api/payments/verify/:reference`, `POST /api/payments/webhook`, `POST /api/payments/subaccount`
- `GET /api/admin/*` — stats, users, boards, bookings, transactions, inquiries (admin only)
- `GET /api/docs` — Swagger UI · `GET /api/openapi.json` — spec
