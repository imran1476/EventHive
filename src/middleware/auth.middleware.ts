import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import type { UserRole } from "../types/express";

function extractToken(header: string | undefined): string | null {
  if (!header) return null;
  const value = header.trim();
  if (!value) return null;

  // Accepts both "Bearer <token>" and the raw "<token>".
  const parts = value.split(/\s+/);
  if (parts.length === 1) return parts[0] ?? null;
  if (parts.length === 2 && parts[0]?.toLowerCase() === "bearer") return parts[1] ?? null;
  return null;
}

/** Verifies the JWT and attaches `{ id, role }` to req.user. Any failure -> 401. */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const token = extractToken(req.headers.authorization);
  if (!token) throw AppError.unauthorized("Authentication token is missing or malformed");

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    if (
      typeof decoded === "string" ||
      !Number.isInteger(decoded.id) ||
      (decoded.role !== "attendee" && decoded.role !== "organizer")
    ) {
      throw new Error("Invalid payload");
    }
    req.user = { id: decoded.id as number, role: decoded.role as UserRole };
    next();
  } catch (error) {
    const expired = error instanceof jwt.TokenExpiredError;
    throw AppError.unauthorized(expired ? "Token has expired" : "Invalid authentication token");
  }
}

/** Role-based access control. Must run after `authenticate`. */
export const authorize =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) throw AppError.unauthorized("Authentication required");
    if (!roles.includes(req.user.role)) {
      throw AppError.forbidden("You do not have permission to perform this action");
    }
    next();
  };
