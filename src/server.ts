import app from "./app";
import { env } from "./config/env";
import { pool } from "./config/db";
import { initDb } from "./database/schema";

async function bootstrap(): Promise<void> {
  try {
    await initDb();
    const server = app.listen(env.PORT, () => {
      console.log(`EventHive API listening on port ${env.PORT}`);
    });

    const shutdown = (signal: string) => {
      console.log(`${signal} received, shutting down...`);
      server.close(() => pool.end().finally(() => process.exit(0)));
    };
    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

// On Vercel the platform invokes the exported Express app per request (serverless),
// so we only open a port when running as a normal Node process (local, Render, Railway).
if (!env.IS_SERVERLESS) {
  void bootstrap();
}

export default app;
