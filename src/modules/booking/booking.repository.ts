import type { Queryable } from "../../config/db";

export type BookingStatus = "confirmed" | "cancelled";

export interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  updated_at: Date;
}

export interface BookingWithEventRow {
  id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  event_id: number;
  event_title: string;
  event_date: Date;
  event_location: string;
}

const COLUMNS =
  "id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at";

export const bookingRepository = {
  async create(
    db: Queryable,
    data: { event_id: number; attendee_id: number; tickets_booked: number; total_price: string },
  ): Promise<BookingRow> {
    const { rows } = await db.query<BookingRow>(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, $4, 'confirmed')
       RETURNING ${COLUMNS}`,
      [data.event_id, data.attendee_id, data.tickets_booked, data.total_price],
    );
    return rows[0] as BookingRow;
  },

  async findByAttendee(db: Queryable, attendeeId: number): Promise<BookingWithEventRow[]> {
    const { rows } = await db.query<BookingWithEventRow>(
      `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
              e.id AS event_id, e.title AS event_title, e.date AS event_date, e.location AS event_location
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.attendee_id = $1
       ORDER BY b.created_at DESC, b.id DESC`,
      [attendeeId],
    );
    return rows;
  },

  async findById(db: Queryable, id: number, lock = false): Promise<BookingRow | null> {
    const { rows } = await db.query<BookingRow>(
      `SELECT ${COLUMNS} FROM bookings WHERE id = $1${lock ? " FOR UPDATE" : ""}`,
      [id],
    );
    return rows[0] ?? null;
  },

  async markCancelled(db: Queryable, id: number): Promise<BookingRow> {
    const { rows } = await db.query<BookingRow>(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id],
    );
    return rows[0] as BookingRow;
  },

  async adjustEventSeats(db: Queryable, eventId: number, delta: number): Promise<void> {
    await db.query(
      `UPDATE events SET available_seats = available_seats + $1, updated_at = NOW() WHERE id = $2`,
      [delta, eventId],
    );
  },
};
