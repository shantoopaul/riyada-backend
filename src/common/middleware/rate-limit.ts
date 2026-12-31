import type { Request } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../config/env.js";

// Same convention as the default limiter: inactive under NODE_ENV=test.
const skipInTest = () => env.NODE_ENV === "test";

const tooManyRequests = {
  success: false,
  statusCode: 429,
  message: "Too many requests, please try again later.",
  errorMessages: [
    { path: "", message: "Too many requests, please try again later." },
  ],
};

// Docs assets would otherwise burn the API budget on every page load.
const isUnmetered = (path: string): boolean =>
  path === "/health" ||
  path === "/openapi.json" ||
  path.startsWith("/docs");

export const defaultRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300, // canonical name since v7 ("max" is a deprecated alias)
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => isUnmetered(req.path),
  message: tooManyRequests,
});

// Strict per-IP limits for the OTP reset flow (DECISIONS #31).
// Per-email abuse is handled by the service-layer resend cooldown.
export const passwordResetRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: tooManyRequests,
});

export const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: tooManyRequests,
});
