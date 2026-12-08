# Elevate Realty API

This Express API uses PostgreSQL for property records, enquiries, owner listing submissions, and newsletter subscriptions.

## Setup

1. Install PostgreSQL and create a database named `elevate_realty`.
2. Copy `.env.example` to `.env` in this folder and configure either `DATABASE_URL` or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`.
3. From this folder, run `npm install`.
4. Create the tables and insert sample property data with `npm run db:setup`.
5. Start the API with `npm run dev`.
6. Keep the frontend `.env` value `VITE_API_URL=http://localhost:3000/api`. For deployment, set the database variables in the backend service environment and `VITE_API_URL` in the frontend environment.
7. In the Supabase SQL Editor, run the repository-root `supabase-auth.sql` once. It creates a protected `public.profiles` table and syncs each Supabase Auth user’s ID, email, and full name into it.

The API health check is at `GET /api/health`. Available endpoints:

- `GET /api/properties?mode=Buy|Rent`
- `POST /api/enquiries`
- `POST /api/newsletter`
- `POST /api/owner-listings`

The API validates requests, uses parameterized SQL, restricts browser origins through `CLIENT_ORIGIN`, and rate-limits submissions. Login and registration use Supabase Auth from the frontend; credentials remain in Supabase Auth and are never copied into `public.profiles`. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the frontend environment. Use only the public anon/publishable key in frontend code, never the Supabase service-role key.
