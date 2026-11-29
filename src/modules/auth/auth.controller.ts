import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import type { LoginInput, SignupInput } from "./auth.schema";
import { authService } from "./auth.service";

export const authController = {
  async signup(req: Request, res: Response): Promise<void> {
    const user = await authService.signup(req.body as SignupInput);
    sendSuccess(res, 201, "User registered successfully", user);
  },

  async login(req: Request, res: Response): Promise<void> {
    const result = await authService.login(req.body as LoginInput);
    sendSuccess(res, 200, "Login successful", result);
  },
};
