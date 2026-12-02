# 🎉 EventHive API

Event & Ticket Booking Platform backend: community events, seat-count inventory, role-based access (attendee / organizer).

| | |
|---|---|
| **Live URL** | `https://eventhive-api-dusky.vercel.app/` ← replace after deploying |
| **GitHub** | `https://github.com/imran1476/EventHive` |
| **Interview Video** | `https://drive.google.com/drive/folders/1-0CSTXyV5-ZmSh62soxjovvcl1tTCv4p?usp=sharing` ← replace |

## Tech stack

Node.js 22 · TypeScript (strict) · Express 5 · PostgreSQL via native `pg` Pool (raw parameterized SQL, no ORM) · bcrypt (10 salt rounds) · jsonwebtoken · Zod · Helmet + CORS · tsup (build).

## Architecture

Feature-based modules with a layered flow: **route → controller → service → repository**.

```
src/
├── app.ts                  Express app (middleware + routes)
├── server.ts               Entry point (listen locally, export app for Vercel)
├── config/                 env.ts (validated env), db.ts (Pool + withTransaction)
├── database/schema.ts      CREATE TABLE statements, auto-run on start
├── middleware/             auth (JWT + RBAC), validate (Zod), error (centralized)
├── types/express.d.ts      req.user typing
├── utils/                  AppError, response helper, parseId, zod helpers
└── modules/
    ├── auth/               route, controller, service, repository, schema
    ├── event/              route, controller, service, repository, schema
    └── booking/            route, controller, service, repository, schema
```

Key design decisions

- **Concurrency-safe seats**: booking, cancelling, updating and deleting events run inside a transaction and lock the event row (`SELECT … FOR UPDATE`), so parallel requests can never oversell. `CHECK (available_seats >= 0 AND available_seats <= total_seats)` is the second line of defence.
- **Parameterized SQL everywhere** (`$1, $2 …`); the dynamic `UPDATE` only whitelists column names and parameterizes every value. `ILIKE` wildcards in `?search=` are escaped.
- **Centralized errors**: custom `AppError` + 4-argument error middleware. Stack traces and raw SQL errors are never exposed.
- **Check order on `:id` routes**: validate id (400) → resource exists (404) → ownership/permission (403).
- **Money** is stored as `NUMERIC(10,2)` and returned as a string (`"1500.00"`); totals are computed in integer cents.
- **Auth header**: both `Authorization: Bearer <token>` and `Authorization: <token>` are accepted.

## Setup (local)

```bash
git clone https://github.com/YOUR-USERNAME/eventhive-api.git
cd eventhive-api
npm install
cp .env.example .env        # then edit values
npm run dev                 # http://localhost:5000
```

Tables are created automatically on start (or run `database/schema.sql` manually).

### Environment variables (`.env.example`)

```env
PORT=5000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DB_NAME?sslmode=require
JWT_SECRET=change-this-to-a-long-random-string
JWT_EXPIRES_IN=7d
```

### Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Run with hot reload (tsx) |
| `npm run build` | Bundle to `dist/server.js` (tsup) |
| `npm start` | Run the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run smoke-test` | End-to-end test of all 10 endpoints (`BASE_URL=https://your-url npm run smoke-test`) |

## Deployment (Vercel + NeonDB)

1. Create a free database on [Neon](https://neon.tech) and copy the connection string.
2. `npm i -g vercel` → `vercel login`
3. In the Vercel project settings add env vars: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`.
4. `vercel --prod`
5. Run `BASE_URL=https://YOUR-APP.vercel.app npm run smoke-test`.

`vercel.json` routes every request to `dist/server.js` (built by `npm run build`).

## API documentation

Base path: `/api/v1`. Protected endpoints need `Authorization: Bearer <JWT>`.

Success: `{ "success": true, "message": "...", "data": ... }`
Error: `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }` (`errors` only for validation failures)

### Auth

| # | Endpoint | Access | Success | Errors |
|---|---|---|---|---|
| 1 | `POST /auth/signup` | Public | 201 | 400, 409 |
| 2 | `POST /auth/login` | Public | 200 | 400, 401 |

**Signup body**: `{ "name", "email", "password", "role"?: "attendee" | "organizer" }` (role defaults to `attendee`; password min 6 chars)
**Login body**: `{ "email", "password" }` → `data: { token, user: { id, name, email, role } }`

### Events

| # | Endpoint | Access | Success | Errors |
|---|---|---|---|---|
| 3 | `POST /events` | Organizer | 201 | 400, 401, 403 |
| 4 | `GET /events?search=` | Public | 200 | – |
| 5 | `GET /events/:id` | Public (includes `organizer`) | 200 | 400, 404 |
| 6 | `PATCH /events/:id` | Owner organizer | 200 | 400, 401, 403, 404 |
| 7 | `DELETE /events/:id` | Owner organizer | 200 (`data: null`) | 400, 401, 403, 404 |

**Create body**: `{ "title", "description", "category", "date" (ISO 8601), "location", "total_seats" (>0), "price" (>=0, max 2 decimals) }`
**Update body**: any subset of those fields (at least one). If `total_seats` changes: `available_seats = new_total − confirmed tickets sold` (400 if negative).
**Delete**: blocked with 400 if the event has confirmed bookings; cancelled bookings are removed by cascade.

### Bookings

| # | Endpoint | Access | Success | Errors |
|---|---|---|---|---|
| 8 | `POST /bookings` | Any authenticated user | 201 | 400, 401, 403, 404 |
| 9 | `GET /bookings` | Any authenticated user (own, newest first) | 200 | 401 |
| 10 | `PATCH /bookings/:id/cancel` | Booking owner | 200 | 400, 401, 403, 404, 409 |

**Book body**: `{ "event_id", "tickets_booked" }`. Rules (in order): event exists (404) → not own event (403) → event not in the past (400) → enough seats (400) → `total_price = price × tickets`.
**Cancel rules**: booking exists (404) → is yours (403) → not already cancelled (409) → event not started (400) → seats are returned to the event.

### Status codes

`200` OK · `201` Created · `400` validation / business rule · `401` missing, invalid or expired token · `403` forbidden · `404` not found · `409` conflict · `500` unexpected error

## Interview video

Questions answered: *(pick 2 and list them here)*. Link is at the top of this README.
