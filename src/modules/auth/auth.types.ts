import type { PublicUser } from "../users/users.types.js";

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
  contactNumber?: string;
  inviteToken: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type RefreshInput = {
  refreshToken: string;
};

export type UpdatePasswordInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export type RequestPasswordResetInput = {
  email: string;
};

export type VerifyOtpInput = {
  email: string;
  otp: string;
};

export type ResetPasswordInput = {
  resetToken: string;
  password: string;
  confirmPassword: string;
};

export type AuthTokenResponse = {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
};

export type UpdatePasswordResponse = {
  accessToken: string;
  refreshToken: string;
};
