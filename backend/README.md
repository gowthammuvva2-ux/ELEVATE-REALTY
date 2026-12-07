# Elevate Realty API

This Express API uses PostgreSQL for property records, enquiries, owner listing submissions, and newsletter subscriptions.

## Setup

1. Install PostgreSQL and create a database named `elevate_realty`.
2. Copy `.env.example` to `.env` in this folder and set `DATABASE_URL` to your own PostgreSQL connection string.
3. From this folder, run `npm install`.
4. Create the tables and insert sample property data with `npm run db:setup`.
5. Start the API with `npm run dev`.
6. Keep the frontend `.env` value `VITE_API_URL=http://localhost:3000/api`.

The API health check is at `GET /api/health`. Available endpoints:

- `GET /api/properties?mode=Buy|Rent`
- `POST /api/enquiries`
- `POST /api/newsletter`
- `POST /api/owner-listings`

The API validates requests, uses parameterized SQL, restricts browser origins through `CLIENT_ORIGIN`, and rate-limits submissions. Do not commit `.env` or put database credentials in frontend `VITE_` variables. Login and registration still need a dedicated authentication provider; these endpoints do not store passwords.
