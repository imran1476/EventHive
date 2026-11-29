import { Router } from "express";
import { validateBody } from "../../middleware/validate.middleware";
import { authController } from "./auth.controller";
import { loginSchema, signupSchema } from "./auth.schema";

const router = Router();

router.post("/signup", validateBody(signupSchema), authController.signup);
router.post("/login", validateBody(loginSchema), authController.login);

export const authRoutes = router;
