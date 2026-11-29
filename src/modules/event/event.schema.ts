import { z } from "zod";
import { positiveInt, requiredString } from "../../utils/zodHelpers";

const dateField = z
  .string({ error: (i) => (i.input === undefined ? "Date is required" : "Date must be a string") })
  .trim()
  .refine((v) => v.length > 0 && !Number.isNaN(Date.parse(v)), "Date must be a valid date-time (ISO 8601)")
  .transform((v) => new Date(v).toISOString());

const priceField = z
  .number({ error: (i) => (i.input === undefined ? "Price is required" : "Price must be a number") })
  .min(0, "Price must be 0 or greater")
  .max(1_000_000, "Price is too large")
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "Price can have at most 2 decimal places");

const totalSeatsField = positiveInt("Total seats", 1_000_000).pipe(
  z.number().min(1, "Total seats must be greater than 0"),
);

export const createEventSchema = z.object({
  title: requiredString("Title"),
  description: requiredString("Description", 10_000),
  category: requiredString("Category", 100),
  date: dateField,
  location: requiredString("Location"),
  total_seats: totalSeatsField,
  price: priceField,
});

export const updateEventSchema = z
  .object({
    title: requiredString("Title"),
    description: requiredString("Description", 10_000),
    category: requiredString("Category", 100),
    date: dateField,
    location: requiredString("Location"),
    total_seats: totalSeatsField,
    price: priceField,
  })
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one updatable field is required (title, description, category, date, location, total_seats, price)",
  });

export const searchQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
