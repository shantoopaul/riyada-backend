import { randomUUID } from "node:crypto";
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import { ApiError } from "../errors/ApiError.js";
import type { UserRole } from "../../modules/users/users.types.js";

export type AccessTokenPayload = JwtPayload & {
  sub: string;
  role: UserRole;
  tokenVersion: number;
  type: "access";
};

export type RefreshTokenPayload = JwtPayload & {
  sub: string;
  tokenVersion: number;
  type: "refresh";
};

export type InviteTokenPayload = JwtPayload & {
  email: string;
  type: "invite";
  /** Unique token id, recorded when the invite is used. */
  jti: string;
};

export type ResetTokenPayload = JwtPayload & {
  sub: string;
  tokenVersion: number;
  type: "reset";
};

const sign = (payload: object, secret: string, expiresIn: string): string =>
  jwt.sign(payload, secret, {
    expiresIn: expiresIn as SignOptions["expiresIn"],
  });

const verify = <T extends JwtPayload>(
  token: string,
  secret: string,
  expectedType: string,
): T => {
  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === "string" || decoded.type !== expectedType) {
      throw new Error("Invalid token type");
    }
    return decoded as T;
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }
};

export const signAccessToken = (payload: {
  sub: string;
  role: UserRole;
  tokenVersion: number;
}): string =>
  sign(
    { ...payload, type: "access" },
    env.JWT_ACCESS_SECRET,
    env.JWT_ACCESS_EXPIRES_IN,
  );

export const verifyAccessToken = (token: string): AccessTokenPayload =>
  verify<AccessTokenPayload>(token, env.JWT_ACCESS_SECRET, "access");

// Dedicated secret: an access-secret leak cannot mint refresh tokens (DECISIONS #27).
export const signRefreshToken = (payload: {
  sub: string;
  tokenVersion: number;
}): string =>
  sign(
    { ...payload, type: "refresh" },
    env.JWT_REFRESH_SECRET,
    env.JWT_REFRESH_EXPIRES_IN,
  );

export const verifyRefreshToken = (token: string): RefreshTokenPayload =>
  verify<RefreshTokenPayload>(token, env.JWT_REFRESH_SECRET, "refresh");

// Every invite gets its own jti so re-inviting produces a new link and the
// previous link for that email stops matching the active invitation.
export const signInviteToken = (email: string): string =>
  jwt.sign(
    { email: email.toLowerCase(), type: "invite" },
    env.JWT_ACCESS_SECRET,
    { expiresIn: "7d", jwtid: randomUUID() },
  );

export const verifyInviteToken = (token: string): InviteTokenPayload =>
  verify<InviteTokenPayload>(token, env.JWT_ACCESS_SECRET, "invite");

export const signResetToken = (payload: {
  sub: string;
  tokenVersion: number;
}): string => sign({ ...payload, type: "reset" }, env.JWT_ACCESS_SECRET, "15m");

export const verifyResetToken = (token: string): ResetTokenPayload =>
  verify<ResetTokenPayload>(token, env.JWT_ACCESS_SECRET, "reset");
