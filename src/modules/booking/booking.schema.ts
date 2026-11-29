import { z } from "zod";
import { positiveInt } from "../../utils/zodHelpers";

export const createBookingSchema = z.object({
  event_id: positiveInt("Event id"),
  tickets_booked: positiveInt("Tickets booked", 1_000_000),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
