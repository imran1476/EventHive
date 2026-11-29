import { AppError } from "./AppError";

const MAX_PG_INT = 2_147_483_647;

/** Parses a positive integer path parameter or throws 400. */
export function parseId(raw: unknown, field = "id"): number {
  const value = typeof raw === "string" ? raw.trim() : "";
  const id = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(id) || id < 1 || id > MAX_PG_INT) {
    throw AppError.badRequest("Validation Error", [
      { field, message: "Must be a positive integer" },
    ]);
  }
  return id;
}
