# RentFlow — Rental Management SaaS MVP

A focused web-first SaaS MVP for tenants, individual landlords, and small property managers to manage monthly rent cycles, electricity meter readings, external payments with proof, documents, and maintenance requests.

## Quick Start (Local Mock Mode)

RentFlow runs out of the box with seeded demo data when Supabase environment variables are not set.

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and sign in with OTP `123456` or use the one-click **Demo Landlord (Arjun)** / **Demo Tenant (Priya)** buttons.

## Scripts

- `npm run dev` — Start local development server
- `npm run build` — Production build
- `npm run test` — Run Vitest unit & integration tests
- `npm run lint` — Run ESLint

## Connecting Supabase (Production / Staging)

1. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Apply the SQL schema and RLS policies in `supabase/migrations/0001_initial_schema.sql` to your Supabase PostgreSQL database.
3. Deploy to Vercel with the same environment variables configured.
