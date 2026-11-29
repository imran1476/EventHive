import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { parseWith } from "../utils/validation";

/** Validates req.body with a Zod schema and replaces it with the parsed value. */
export const validateBody =
  <T>(schema: ZodType<T>) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    req.body = parseWith(schema, req.body);
    next();
  };
