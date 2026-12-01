import { pool, withTransaction } from "../../config/db";
import type { AuthUser } from "../../types/express";
import { AppError } from "../../utils/AppError";
import { eventRepository } from "../event/event.repository";
import { bookingRepository, type BookingRow } from "./booking.repository";
import type { CreateBookingInput } from "./booking.schema";
