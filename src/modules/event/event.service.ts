import { pool, withTransaction } from "../../config/db";
import type { AuthUser } from "../../types/express";
import { AppError } from "../../utils/AppError";
import type { CreateEventInput, UpdateEventInput } from "./event.schema";
import { eventRepository, type EventRow, type EventWithOrganizerRow } from "./event.repository";

export const eventService = {
  create(user: AuthUser, input: CreateEventInput): Promise<EventRow> {
    // organizer_id always comes from the verified JWT, never from the body.
    return eventRepository.create(pool, { ...input, organizer_id: user.id });
  },

  list(search?: string): Promise<EventRow[]> {
    return eventRepository.findAll(pool, search || undefined);
  },

  async getById(id: number) {
    const row: EventWithOrganizerRow | null = await eventRepository.findByIdWithOrganizer(pool, id);
    if (!row) throw AppError.notFound("Event not found");

    const { organizer_name, organizer_email, ...event } = row;
    return {
      id: event.id,
      title: event.title,
      description: event.description,
      category: event.category,
      date: event.date,
      location: event.location,
      total_seats: event.total_seats,
      available_seats: event.available_seats,
      price: event.price,
      organizer_id: event.organizer_id,
      organizer: { id: event.organizer_id, name: organizer_name, email: organizer_email },
      created_at: event.created_at,
      updated_at: event.updated_at,
    };
  },

  /** 404 if missing, 403 if the caller is not the organizer who created it. */
  async assertOwner(id: number, user: AuthUser): Promise<EventRow> {
    const event = await eventRepository.findById(pool, id);
    if (!event) throw AppError.notFound("Event not found");
    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw AppError.forbidden("You can only modify events that you created");
    }
    return event;
  },

  async update(id: number, user: AuthUser, input: UpdateEventInput): Promise<EventRow> {
    return withTransaction(async (client) => {
      // Lock the row so seat maths cannot race with concurrent bookings.
      const event = await eventRepository.findById(client, id, true);
      if (!event) throw AppError.notFound("Event not found");
      if (user.role !== "organizer" || event.organizer_id !== user.id) {
        throw AppError.forbidden("You can only modify events that you created");
      }

      let availableSeats: number | undefined;
      if (input.total_seats !== undefined) {
        const sold = await eventRepository.countSoldTickets(client, id);
        availableSeats = input.total_seats - sold;
        if (availableSeats < 0) {
          throw AppError.badRequest(
            `Total seats cannot be lower than the number of tickets already sold (${sold})`,
          );
        }
      }

      return eventRepository.update(client, id, input, availableSeats);
    });
  },

  async remove(id: number, user: AuthUser): Promise<void> {
    await withTransaction(async (client) => {
      const event = await eventRepository.findById(client, id, true);
      if (!event) throw AppError.notFound("Event not found");
      if (user.role !== "organizer" || event.organizer_id !== user.id) {
        throw AppError.forbidden("You can only delete events that you created");
      }

      const confirmed = await eventRepository.countConfirmedBookings(client, id);
      if (confirmed > 0) {
        throw AppError.badRequest("Cannot delete an event that has confirmed bookings");
      }
      await eventRepository.delete(client, id); // cancelled bookings cascade
    });
  },
};
