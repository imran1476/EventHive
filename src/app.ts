import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { initDb } from "./database/schema";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import { authRoutes } from "./modules/auth/auth.route";
import { bookingRoutes } from "./modules/booking/booking.route";
import { eventRoutes } from "./modules/event/event.route";

const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "EventHive API is running",
    data: { version: "v1", docs: "/api/v1" },
  });
});

// Makes sure the tables exist before any API call (important on serverless cold starts).
app.use("/api", async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await initDb();
    next();
  } catch (error) {
    next(error);
  }
});

app.get("/api/v1/health", (_req: Request, res: Response) => {
  res.status(200).json({ success: true, message: "OK", data: { status: "healthy" } });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
