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
