import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { parseWith } from "../utils/validation";


export const validateBody =
  <T>(schema: ZodType<T>) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    req.body = parseWith(schema, req.body);
    next();
  };
