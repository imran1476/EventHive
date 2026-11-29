import { pool, withTransaction } from "../../config/db";
import type { AuthUser } from "../../types/express";
import { AppError } from "../../utils/AppError";
import { eventRepository } from "../event/event.repository";
import { bookingRepository, type BookingRow } from "./booking.repository";
import type { CreateBookingInput } from "./booking.schema";

/** price (e.g. "1500.00") x tickets, computed in integer cents to avoid float errors. */
function calculateTotal(price: string, tickets: number): string {
  const cents = Math.round(Number(price) * 100);
  return ((cents * tickets) / 100).toFixed(2);
}

export const bookingService = {
  async create(user: AuthUser, input: CreateBookingInput): Promise<BookingRow> {
    return withTransaction(async (client) => {
      // Row lock: two people booking the last seats at once cannot both succeed.
      const event = await eventRepository.findById(client, input.event_id, true);
      if (!event) throw AppError.notFound("Event not found");

      if (event.organizer_id === user.id) {
        throw AppError.forbidden("Organizers cannot book tickets for their own events");
      }
      if (event.date.getTime() <= Date.now()) {
        throw AppError.badRequest("This event has already passed");
      }
      if (event.available_seats < input.tickets_booked) {
        throw AppError.badRequest("Insufficient available seats for this event");
      }

      await bookingRepository.adjustEventSeats(client, event.id, -input.tickets_booked);
      return bookingRepository.create(client, {
        event_id: event.id,
        attendee_id: user.id,
        tickets_booked: input.tickets_booked,
        total_price: calculateTotal(event.price, input.tickets_booked),
      });
    });
  },

  async listMine(user: AuthUser) {
    const rows = await bookingRepository.findByAttendee(pool, user.id);
    return rows.map((r) => ({
      id: r.id,
      event: {
        id: r.event_id,
        title: r.event_title,
        date: r.event_date,
        location: r.event_location,
      },
      tickets_booked: r.tickets_booked,
      total_price: r.total_price,
      status: r.status,
      created_at: r.created_at,
    }));
  },

  async cancel(user: AuthUser, id: number): Promise<BookingRow> {
    return withTransaction(async (client) => {
      const booking = await bookingRepository.findById(client, id, true);
      if (!booking) throw AppError.notFound("Booking not found");
      if (booking.attendee_id !== user.id) {
        throw AppError.forbidden("You can only cancel your own bookings");
      }
      if (booking.status === "cancelled") {
        throw AppError.conflict("Booking is already cancelled");
      }

      const event = await eventRepository.findById(client, booking.event_id, true);
      if (!event) throw AppError.notFound("Event not found");
      if (event.date.getTime() <= Date.now()) {
        throw AppError.badRequest("Booking cannot be cancelled after the event has started");
      }

      const cancelled = await bookingRepository.markCancelled(client, booking.id);
      await bookingRepository.adjustEventSeats(client, event.id, booking.tickets_booked);
      return cancelled;
    });
  },
};
