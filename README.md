# CampusBite

Campus food pre-ordering with scheduled pickup — built for university campuses.

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS
- Supabase (Auth, PostgreSQL, Realtime, Storage, Edge Functions)
- TanStack Query
- React Router DOM
- Razorpay (payments)
- Vercel (deployment)

## Getting Started

### Prerequisites

- Node.js 18+
- A Supabase project
- A Razorpay account (for online payments)

### Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Fill in .env with your Supabase URL and anon key
# Get them from Supabase Project Settings → API

# Run development server
npm run dev
```

### Database Setup

Run the SQL migration files in `supabase/migrations/` against your Supabase project in order:

1. `001_schema.sql`
2. `002_functions.sql`
3. `003_rls.sql`
4. `004_seed_demo.sql`
...and so on.

### Environment Variables

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon public key |

## Project Structure

```
src/
  components/     # Reusable UI components
  contexts/       # React context providers (Auth)
  hooks/          # Custom React hooks
  lib/            # Supabase client, utilities
  pages/          # Page components (Landing, Login, Register, Outlets)
  services/       # Supabase data access functions
  types/          # TypeScript type definitions
  ui/             # Base UI components (Button, Skeleton, etc.)
```

## Routes

| Path | Component | Access |
|------|-----------|--------|
| `/` | Landing | Public |
| `/login` | Login | Public |
| `/register` | Register | Public |
| `/outlets` | Outlets | Public |

## License

MIT
