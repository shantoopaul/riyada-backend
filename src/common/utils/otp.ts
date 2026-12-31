import crypto from "node:crypto";
import { env } from "../../config/env.js";

export const generateOtp = (): string =>
  crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");

export const hashOtp = (otp: string): string =>
  crypto
    .createHash("sha256")
    .update(`${otp}:${env.JWT_ACCESS_SECRET}`)
    .digest("hex");

export const verifyOtpHash = (otp: string, expectedHash: string): boolean => {
  const candidate = Buffer.from(hashOtp(otp));
  const expected = Buffer.from(expectedHash);

  return (
    candidate.length === expected.length &&
    crypto.timingSafeEqual(candidate, expected)
  );
};
