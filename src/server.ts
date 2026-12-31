import { createServer } from "node:http";
import { createApp } from "./app.js";
import { renumberOrders, renumberUsers } from "./common/utils/renumber.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

async function bootstrap() {
  await connectDB();
  const [usersChanged, ordersChanged] = await Promise.all([
    renumberUsers(),
    renumberOrders(),
  ]);
  if (usersChanged > 0 || ordersChanged > 0) {
    logger.info(
      { usersChanged, ordersChanged },
      "Normalized sequence numbers",
    );
  }
  const app = createApp();
  const server = createServer(app);

  server.listen(env.PORT, () => {
    logger.info(`🚀 Server listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    logger.warn(`${signal} received — shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    // hard kill if it takes too long
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "Unhandled rejection");
    void shutdown("unhandledRejection");
  });
  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "Uncaught exception");
    void shutdown("uncaughtException");
  });
}

bootstrap().catch((err) => {
  logger.fatal({ err }, "Failed to start server");
  process.exit(1);
});
