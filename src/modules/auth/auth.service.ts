import { ApiError } from "../../common/errors/ApiError.js";
import {
  signAccessToken,
  signInviteToken,
  signRefreshToken,
  signResetToken,
  verifyInviteToken,
  verifyRefreshToken,
  verifyResetToken,
  type InviteTokenPayload,
} from "../../common/utils/jwt.js";
import { sendMail } from "../../common/utils/mailer.js";
import { generateOtp, hashOtp, verifyOtpHash } from "../../common/utils/otp.js";
import { comparePassword, hashPassword } from "../../common/utils/password.js";
import { env } from "../../config/env.js";
import { User } from "../users/users.model.js";
import { toPublicUser } from "../users/users.service.js";
import {
  ACCESS_PENDING_MESSAGE,
  type PublicUser,
} from "../users/users.types.js";
import { Otp } from "./otp.model.js";
import { Invite } from "./invite.model.js";
import type { IUser } from "../users/users.types.js";
import type { HydratedDocument } from "mongoose";
import type {
  AuthTokenResponse,
  LoginInput,
  RefreshInput,
  RegisterInput,
  RequestPasswordResetInput,
  ResetPasswordInput,
  UpdatePasswordInput,
  UpdatePasswordResponse,
  VerifyOtpInput,
} from "./auth.types.js";
import { logger } from "../../config/logger.js";

const OTP_RESEND_COOLDOWN_MS = 60_000;
const RESET_REQUEST_MESSAGE =
  "If an account exists, an OTP has been sent to the email address.";

const issueTokens = (user: HydratedDocument<IUser>): AuthTokenResponse => ({
  accessToken: signAccessToken({
    sub: user._id.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion,
  }),
  refreshToken: signRefreshToken({
    sub: user._id.toString(),
    tokenVersion: user.tokenVersion,
  }),
  user: toPublicUser(user),
});

const sendInvite = async (rawEmail: string): Promise<null> => {
  const email = rawEmail.toLowerCase();

  if (!email) {
    throw new ApiError(400, "Email is required");
  }

  const exists = await User.exists({ email });

  if (exists) {
    throw new ApiError(
      409,
      "Account already exists. Please try again with another email address.",
    );
  }

  const inviteToken = signInviteToken(email);
  const tokenPayload = verifyInviteToken(inviteToken);
  const expiresAt = new Date(
    (tokenPayload.exp ?? Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60) * 1000,
  );

  // One invitation per email: a new invite replaces the previous link and
  // makes it invalid immediately.
  await Invite.findOneAndUpdate(
    { _id: email },
    { $set: { jti: tokenPayload.jti, usedAt: null, expiresAt } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  const baseUrl = env.BASE_URL ?? "http://localhost:3000";
  const registerUrl = `${baseUrl}/register?inviteToken=${encodeURIComponent(inviteToken)}`;

  await sendMail({
    to: email,
    subject: "Welcome to Riyada-Alkhalij! Please Verify Your Email",
    html: `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 5px;">
        <h2 style="color: #27ae60; text-align: center;">Welcome to Riyada-Alkhalij!</h2>
        <p>Please verify your email and register to join our community!</p>
        <p>Please verify your email address by clicking the link below:</p>
        <div style="text-align: center; margin: 20px 0;">
          <a
            href="${registerUrl}"
            style="display: inline-block; padding: 10px 20px; color: #fff; background-color: #27ae60; text-decoration: none; border-radius: 4px; font-size: 16px;">
            Verify email
          </a>
        </div>
        <p>Best wishes,<br />Riyada-Alkhalij Team</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #777;">This is an automated message, please do not reply to this email.</p>
      </div>
    `,
  });

  return null;
};

const findActiveInvite = async (
  invite: InviteTokenPayload,
): Promise<{ email: string; jti: string }> => {
  const email = invite.email.toLowerCase();
  const jti = invite.jti;

  if (typeof jti !== "string" || jti === "") {
    throw new ApiError(401, "Invalid or expired invite token");
  }

  const record = await Invite.findById(email).lean();

  // No invite, or this link was replaced by a newer invitation for the same
  // email: only the latest link is valid.
  if (!record || record.jti !== jti) {
    throw new ApiError(401, "Invalid or expired invite token");
  }

  if (record.usedAt) {
    throw new ApiError(401, "Invite token has already been used");
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(401, "Invalid or expired invite token");
  }

  return { email, jti };
};

const validateInvite = async (token: string): Promise<{ email: string }> => {
  const active = await findActiveInvite(verifyInviteToken(token));
  return { email: active.email };
};

const register = async (payload: RegisterInput): Promise<PublicUser> => {
  const invite = verifyInviteToken(payload.inviteToken);
  const email = payload.email.toLowerCase();

  if (invite.email !== email) {
    throw new ApiError(400, "Invite token does not match email");
  }

  const active = await findActiveInvite(invite);

  const exists = await User.exists({ email });

  if (exists) {
    throw new ApiError(409, "Email already exists");
  }

  const passwordHash = await hashPassword(payload.password);

  // Claim the link before creating the account so two concurrent requests
  // cannot both register with the same invite. The link stays used even if
  // the account is deleted later.
  const claimed = await Invite.findOneAndUpdate(
    { _id: active.email, jti: active.jti, usedAt: null },
    { $set: { usedAt: new Date() } },
    { new: true },
  );

  if (!claimed) {
    const current = await Invite.findById(active.email).lean();
    if (current && current.jti === active.jti && current.usedAt) {
      throw new ApiError(401, "Invite token has already been used");
    }
    throw new ApiError(401, "Invalid or expired invite token");
  }

  let user: HydratedDocument<IUser>;
  try {
    user = await User.create({
      userName: payload.name,
      email,
      passwordHash,
      role: "EMPLOYEE",
      hasAccess: false,
      contactNumber: payload.contactNumber ?? "empty",
    });
  } catch (error) {
    // Creating the account failed, so release the link for another attempt.
    await Invite.updateOne(
      { _id: active.email, jti: active.jti },
      { $set: { usedAt: null } },
    ).catch(() => undefined);
    if ((error as { code?: number }).code === 11000) {
      throw new ApiError(409, "Email already exists");
    }
    throw error;
  }

  // New employees get no session: a manager must grant access first.
  return toPublicUser(user);
};

const login = async (input: LoginInput): Promise<AuthTokenResponse> => {
  const user = await User.findOne({
    email: input.email.toLowerCase(),
  }).select("+passwordHash");

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const passwordMatches = await comparePassword(
    input.password,
    user.passwordHash,
  );

  if (!passwordMatches) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (user.role !== "MANAGER" && !user.hasAccess) {
    throw new ApiError(403, ACCESS_PENDING_MESSAGE);
  }

  return issueTokens(user);
};

const refresh = async (input: RefreshInput): Promise<AuthTokenResponse> => {
  const payload = verifyRefreshToken(input.refreshToken);
  const user = await User.findById(payload.sub);
  if (!user || user.tokenVersion !== payload.tokenVersion) {
    throw new ApiError(401, "Invalid or expired refresh token");
  }
  if (user.role !== "MANAGER" && !user.hasAccess) {
    throw new ApiError(403, ACCESS_PENDING_MESSAGE);
  }
  return issueTokens(user);
};

const updatePassword = async (
  userId: string,
  input: UpdatePasswordInput,
): Promise<UpdatePasswordResponse> => {
  if (input.newPassword !== input.confirmPassword) {
    throw new ApiError(400, "New password and confirm password must match");
  }

  const user = await User.findById(userId).select("+passwordHash");

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const currentPasswordMatches = await comparePassword(
    input.currentPassword,
    user.passwordHash,
  );

  if (!currentPasswordMatches) {
    throw new ApiError(401, "Incorrect current password");
  }

  const isPreviousPassword = await comparePassword(
    input.newPassword,
    user.passwordHash,
  );

  if (isPreviousPassword) {
    throw new ApiError(400, "New password cannot be the previous password");
  }

  user.passwordHash = await hashPassword(input.newPassword);
  user.tokenVersion += 1;
  await user.save();

  return {
    accessToken: signAccessToken({
      sub: user._id.toString(),
      role: user.role,
      tokenVersion: user.tokenVersion,
    }),
    refreshToken: signRefreshToken({
      sub: user._id.toString(),
      tokenVersion: user.tokenVersion,
    }),
  };
};

const requestPasswordReset = async (
  input: RequestPasswordResetInput,
): Promise<{ message: string }> => {
  const email = input.email.toLowerCase();
  const user = await User.findOne({ email });
  if (user) {
    const now = new Date();
    const existing = await Otp.findOne({ email });
    if (
      existing &&
      now.getTime() - existing.lastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      // Silent skip, identical response: a 429 here would leak account
      // existence. Attempts are NOT reset, so brute-force progress persists.
      logger.warn("OTP re-request within cooldown; skipped");
      return { message: RESET_REQUEST_MESSAGE };
    }
    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
    await Otp.findOneAndUpdate(
      { email },
      { otpHash, expiresAt, attempts: 0, consumedAt: null, lastSentAt: now },
      { upsert: true, new: true },
    );
    await sendMail({
      to: email,
      subject: "OTP For Reset Password",
      text: `Your OTP is ${otp}. It expires in 10 minutes.`,
    });
  }
  return { message: RESET_REQUEST_MESSAGE };
};

const verifyPasswordResetOtp = async (
  input: VerifyOtpInput,
): Promise<{ resetToken: string }> => {
  const email = input.email.toLowerCase();

  const record = await Otp.findOne({
    email,
    consumedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!record) {
    throw new ApiError(400, "Invalid or expired OTP");
  }

  if (record.attempts >= 5) {
    throw new ApiError(429, "Too many OTP attempts. Request a new OTP.");
  }

  if (!verifyOtpHash(input.otp, record.otpHash)) {
    record.attempts += 1;
    await record.save();
    throw new ApiError(400, "Invalid OTP");
  }

  const user = await User.findOne({ email });

  if (!user) {
    throw new ApiError(400, "Invalid OTP");
  }

  record.consumedAt = new Date();
  await record.save();

  return {
    resetToken: signResetToken({
      sub: user._id.toString(),
      tokenVersion: user.tokenVersion,
    }),
  };
};

const resetPassword = async (input: ResetPasswordInput): Promise<null> => {
  if (input.password !== input.confirmPassword) {
    throw new ApiError(400, "Password and confirm password must match");
  }

  const payload = verifyResetToken(input.resetToken);
  const user = await User.findById(payload.sub).select("+passwordHash");

  if (!user || user.tokenVersion !== payload.tokenVersion) {
    throw new ApiError(400, "Invalid or expired reset token");
  }

  const isPreviousPassword = await comparePassword(
    input.password,
    user.passwordHash,
  );

  if (isPreviousPassword) {
    throw new ApiError(400, "New password cannot be the previous password");
  }

  user.passwordHash = await hashPassword(input.password);
  user.tokenVersion += 1;
  await user.save();

  return null;
};

export const AuthService = {
  sendInvite,
  validateInvite,
  register,
  login,
  refresh,
  updatePassword,
  requestPasswordReset,
  verifyPasswordResetOtp,
  resetPassword,
};
