import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import { bookingController } from "./booking.controller";
import { createBookingSchema } from "./booking.schema";

const router = Router();

router.use(authenticate);
router.post("/", validateBody(createBookingSchema), bookingController.create);
router.get("/", bookingController.listMine);
router.patch("/:id/cancel", bookingController.cancel);

export const bookingRoutes = router;
