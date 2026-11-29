import type { Queryable } from "../../config/db";

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string; // NUMERIC comes back from pg as a string, e.g. "1500.00"
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventWithOrganizerRow extends EventRow {
  organizer_name: string;
  organizer_email: string;
}

const COLUMNS =
  "id, title, description, category, date, location, total_seats, available_seats, price, organizer_id, created_at, updated_at";

const UPDATABLE = ["title", "description", "category", "date", "location", "total_seats", "price"] as const;
export type UpdatableField = (typeof UPDATABLE)[number];

/** Escapes LIKE wildcards so user input is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

export const eventRepository = {
  async create(
    db: Queryable,
    data: {
      title: string;
      description: string;
      category: string;
      date: string;
      location: string;
      total_seats: number;
      price: number;
      organizer_id: number;
    },
  ): Promise<EventRow> {
    const { rows } = await db.query<EventRow>(
      `INSERT INTO events
         (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
       RETURNING ${COLUMNS}`,
      [data.title, data.description, data.category, data.date, data.location, data.total_seats, data.price, data.organizer_id],
    );
    return rows[0] as EventRow;
  },

  async findAll(db: Queryable, search?: string): Promise<EventRow[]> {
    if (search) {
      const pattern = `%${escapeLike(search)}%`;
      const { rows } = await db.query<EventRow>(
        `SELECT ${COLUMNS} FROM events
         WHERE title ILIKE $1 OR description ILIKE $1
         ORDER BY created_at DESC, id DESC`,
        [pattern],
      );
      return rows;
    }
    const { rows } = await db.query<EventRow>(
      `SELECT ${COLUMNS} FROM events ORDER BY created_at DESC, id DESC`,
    );
    return rows;
  },

  async findById(db: Queryable, id: number, lock = false): Promise<EventRow | null> {
    const { rows } = await db.query<EventRow>(
      `SELECT ${COLUMNS} FROM events WHERE id = $1${lock ? " FOR UPDATE" : ""}`,
      [id],
    );
    return rows[0] ?? null;
  },

  async findByIdWithOrganizer(db: Queryable, id: number): Promise<EventWithOrganizerRow | null> {
    const { rows } = await db.query<EventWithOrganizerRow>(
      `SELECT e.id, e.title, e.description, e.category, e.date, e.location, e.total_seats,
              e.available_seats, e.price, e.organizer_id, e.created_at, e.updated_at,
              u.name AS organizer_name, u.email AS organizer_email
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       WHERE e.id = $1`,
      [id],
    );
    return rows[0] ?? null;
  },

  /** Sum of tickets in confirmed bookings. */
  async countSoldTickets(db: Queryable, eventId: number): Promise<number> {
    const { rows } = await db.query<{ sold: string }>(
      `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
       FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId],
    );
    return Number(rows[0]?.sold ?? 0);
  },

  async countConfirmedBookings(db: Queryable, eventId: number): Promise<number> {
    const { rows } = await db.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId],
    );
    return Number(rows[0]?.count ?? 0);
  },

  /** Builds the SET clause dynamically; every value stays parameterized. */
  async update(
    db: Queryable,
    id: number,
    fields: Partial<Record<UpdatableField, string | number>>,
    availableSeats?: number,
  ): Promise<EventRow> {
    const sets: string[] = [];
    const values: unknown[] = [];

    for (const key of UPDATABLE) {
      const value = fields[key];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${key} = $${values.length}`);
      }
    }
    if (availableSeats !== undefined) {
      values.push(availableSeats);
      sets.push(`available_seats = $${values.length}`);
    }
    sets.push("updated_at = NOW()");

    values.push(id);
    const { rows } = await db.query<EventRow>(
      `UPDATE events SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING ${COLUMNS}`,
      values,
    );
    return rows[0] as EventRow;
  },

  async delete(db: Queryable, id: number): Promise<void> {
    await db.query("DELETE FROM events WHERE id = $1", [id]);
  },
};
