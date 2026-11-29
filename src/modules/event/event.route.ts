import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import { eventController } from "./event.controller";
import { createEventSchema } from "./event.schema";

const router = Router();

router.get("/", eventController.list);
router.get("/:id", eventController.getById);
router.post("/", authenticate, authorize("organizer"), validateBody(createEventSchema), eventController.create);
router.patch("/:id", authenticate, eventController.update);
router.delete("/:id", authenticate, eventController.remove);

export const eventRoutes = router;
