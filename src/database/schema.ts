import { pool } from "../config/db";

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(255) NOT NULL,
  email       VARCHAR(255) NOT NULL UNIQUE,
  password    TEXT NOT NULL,
  role        VARCHAR(20)  NOT NULL DEFAULT 'attendee'
              CHECK (role IN ('attendee', 'organizer')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id              SERIAL PRIMARY KEY,
  title           VARCHAR(255) NOT NULL,
  description     TEXT NOT NULL,
  category        VARCHAR(100) NOT NULL,
  date            TIMESTAMPTZ NOT NULL,
  location        VARCHAR(255) NOT NULL,
  total_seats     INTEGER NOT NULL CHECK (total_seats > 0),
  available_seats INTEGER NOT NULL CHECK (available_seats >= 0),
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  organizer_id    INTEGER NOT NULL REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT events_available_lte_total CHECK (available_seats <= total_seats)
);

CREATE TABLE IF NOT EXISTS bookings (
  id             SERIAL PRIMARY KEY,
  event_id       INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  attendee_id    INTEGER NOT NULL REFERENCES users(id),
  tickets_booked INTEGER NOT NULL CHECK (tickets_booked > 0),
  total_price    NUMERIC(14, 2) NOT NULL CHECK (total_price >= 0),
  status         VARCHAR(20) NOT NULL DEFAULT 'confirmed'
                 CHECK (status IN ('confirmed', 'cancelled')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_created_at   ON events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_organizer_id ON events (organizer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_attendee   ON bookings (attendee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_event      ON bookings (event_id, status);
`;

const ADVISORY_LOCK_KEY = 727274;
let initPromise: Promise<void> | null = null;

/**
 * Creates the tables if they do not exist yet. Safe to call many times and from
 * many serverless instances at once (guarded by a Postgres advisory lock).
 */
export function initDb(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const client = await pool.connect();
      try {
        await client.query("SELECT pg_advisory_lock($1)", [ADVISORY_LOCK_KEY]);
        await client.query(SCHEMA_SQL);
      } finally {
        try {
          await client.query("SELECT pg_advisory_unlock($1)", [ADVISORY_LOCK_KEY]);
        } finally {
          client.release();
        }
      }
    })().catch((err) => {
      initPromise = null; // allow a retry on the next request
      throw err;
    });
  }
  return initPromise;
}
