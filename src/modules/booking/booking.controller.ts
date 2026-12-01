import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { parseId } from "../../utils/parseId";
import { sendSuccess } from "../../utils/response";
import type { CreateBookingInput } from "./booking.schema";
import { bookingService } from "./booking.service";

const currentUser = (req: Request) => {
  if (!req.user) throw AppError.unauthorized("Authentication required");
  return req.user;
};

export const bookingController = {
  async create(req: Request, res: Response): Promise<void> {
    const booking = await bookingService.create(currentUser(req), req.body as CreateBookingInput);
    sendSuccess(res, 201, "Tickets booked successfully", booking);
  },

  async listMine(req: Request, res: Response): Promise<void> {
    const bookings = await bookingService.listMine(currentUser(req));
    sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
  },
  async cancel(req: Request, res: Response): Promise<void> {
    const booking = await bookingService.cancel(currentUser(req), parseId(req.params.id));
    sendSuccess(res, 200, "Booking cancelled successfully", booking);
  },
};

