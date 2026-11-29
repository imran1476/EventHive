import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "../utils/AppError";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

interface HttpLikeError {
  type?: string;
  code?: string;
}

// Express identifies error middleware by its 4-parameter signature.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
    return;
  }

  const e = err as HttpLikeError;

  // Malformed JSON body etc. (thrown by express.json)
  if (e?.type === "entity.parse.failed") {
    res.status(400).json({ success: false, message: "Invalid JSON in request body" });
    return;
  }
  if (e?.type === "entity.too.large") {
    res.status(413).json({ success: false, message: "Request body too large" });
    return;
  }

  // PostgreSQL: unique violation -> 409, check/foreign-key/not-null violation -> 400
  if (e?.code === "23505") {
    res.status(409).json({ success: false, message: "Resource already exists" });
    return;
  }
  if (e?.code === "23514" || e?.code === "23503" || e?.code === "23502") {
    res.status(400).json({ success: false, message: "Request violates a data integrity rule" });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Internal Server Error" });
};
