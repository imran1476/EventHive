import type { ZodType } from "zod";
import { AppError } from "./AppError";

/** Validates `data` against a Zod schema and returns the parsed value, or throws 400. */
export function parseWith<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.length ? issue.path.join(".") : "body",
      message: issue.message,
    }));
    throw AppError.badRequest("Validation Error", errors);
  }
  return result.data;
}
