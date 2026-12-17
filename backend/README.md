# Elevate Realty API

Express API backed by MongoDB. It serves property listings, stores enquiries and submissions, and supports customer accounts.

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB Community Server or a MongoDB Atlas cluster

## Local setup

1. Start a local MongoDB server or create a MongoDB Atlas cluster.
2. Copy `backend/.env.example` to `backend/.env`.
3. Set `MONGODB_URI` to your MongoDB connection string and keep `MONGODB_DB=elevate_realty`.
4. From the repository root, install API dependencies: `npm install --prefix backend`.
5. Create MongoDB indexes and sample listings: `npm run db:setup --prefix backend`.
6. Start the API: `npm run dev:backend`.
7. In another terminal, start the frontend with `npm run dev`.

The frontend uses `http://localhost:3000/api` by default. Set `VITE_API_URL` in the root `.env` to override it. Set `CLIENT_ORIGIN` in `backend/.env` to the frontend origin(s) allowed to call the API.

## Routes

- `GET /api/health`
- `GET /api/properties?mode=Buy|Rent`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/dashboard/admin`
- `POST /api/dashboard/admin/properties`
- `PATCH /api/dashboard/admin/:collection/:id`
- `GET /api/dashboard/sales/leads`
- `POST /api/dashboard/sales/leads`
- `PATCH /api/dashboard/sales/leads/:id`
- `GET /api/dashboard/organization/members`
- `POST /api/dashboard/organization/members`
- `PATCH /api/dashboard/organization/members/:id`
- `POST /api/enquiries`
- `POST /api/newsletter`
- `POST /api/owner-listings`

Account passwords are hashed with Node.js scrypt. Login sessions use random, opaque HTTP-only cookies; only a hash of each session token is stored in MongoDB, and expired sessions are removed by a TTL index. Registration and login are rate-limited. Public registrations have no staff dashboard access by default.

To grant a registered staff account access, run this from the repository root using the staff member's account email:

```sh
npm run staff:access --prefix backend -- staff@example.com admin,sales,organization
```

Use `admin`, `sales`, and/or `organization` to grant only the needed dashboards. Revoke dashboard access with `npm run staff:access --prefix backend -- staff@example.com none`. This command requires access to the backend MongoDB configuration and should only be run by a trusted workspace operator. Organization directory invites are stored in MongoDB but do not send email or grant dashboard access.

Set `CLIENT_ORIGIN` to the exact frontend origin so credentialed requests are allowed. Keep credentials in `backend/.env`; never commit that file.

Submission routes validate input and are rate-limited. MongoDB indexes enforce unique property slugs, newsletter email addresses, account emails, session tokens, and owner-listing references.
