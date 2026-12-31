import pino from "pino";
import { env } from "./env.js";

const level =
  env.NODE_ENV === "test"
    ? "silent"
    : env.NODE_ENV === "development"
      ? "debug"
      : "info";

// pino-pretty is a local dev dependency and is not available on serverless
// runtimes (and .env files may still set NODE_ENV=development there).
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const usePretty = env.NODE_ENV === "development" && !isServerless;

export const logger = pino({
  level,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "password",
      "newPassword",
      "currentPassword",
      "confirmPassword",
      "otp",
      "token",
      "*.password",
      "*.passwordHash",
      "*.token",
      "*.otp",
    ],
    censor: "[REDACTED]",
  },
  ...(usePretty
    ? {
        transport: {
          target: "pino-pretty",
          options: { colorize: true, translateTime: "SYS:HH:MM:ss.l" },
        },
      }
    : {}),
});
