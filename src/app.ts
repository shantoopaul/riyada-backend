import express from "express";
import cors from "cors";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { openApiDocument } from "./docs/openapi.js";
import { errorHandler } from "./common/errors/error-handler.js";
import { notFoundHandler } from "./common/middleware/not-found.js";
import { defaultRateLimiter } from "./common/middleware/rate-limit.js";
import { ensureDBConnection } from "./config/db.js";
import { apiRouter } from "./routes/index.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.disable("x-powered-by");
  app.use(pinoHttp({ logger }));
  app.use(
    cors({
      origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(","),
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  if (env.NODE_ENV !== "test") {
    app.use(defaultRateLimiter);
  }

  app.get("/health", (_req, res) => {
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: "OK",
      data: { uptime: process.uptime(), env: env.NODE_ENV },
    });
  });

  // API docs. persistAuthorization keeps the bearer token across UI reloads.
  app.get("/openapi.json", (_req, res) => {
    res.json(openApiDocument);
  });
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      swaggerOptions: { persistAuthorization: true },
    }),
  );

  app.use("/v1.0.0/apis", async (_req, _res, next) => {
    try {
      await ensureDBConnection();
      next();
    } catch (error) {
      next(error);
    }
  });
  app.use("/v1.0.0/apis", apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

// Vercel's Node backend runtime uses a module's default export as the handler.
const app = createApp();

export default app;