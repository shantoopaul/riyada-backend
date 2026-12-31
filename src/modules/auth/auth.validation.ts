import { z } from "zod";

const register = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Name is required"),
    email: z.email("Valid email is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    contactNumber: z.string().optional(),
    inviteToken: z.string().min(1, "Invite token is required"),
  }),
});

const validateInvite = z.object({
  query: z.object({
    token: z.string().trim().min(1, "Invite token is required"),
  }),
});

const login = z.object({
  body: z.object({
    email: z.email("Valid email is required"),
    password: z.string().min(1, "Password is required"),
  }),
});

const updatePassword = z.object({
  body: z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm password is required"),
  }),
});

const requestPasswordReset = z.object({
  body: z.object({
    email: z.email("Valid email is required"),
  }),
});

const verifyOtp = z.object({
  body: z.object({
    email: z.email("Valid email is required"),
    otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
  }),
});

const resetPassword = z.object({
  body: z.object({
    resetToken: z.string().min(1, "Reset token is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm password is required"),
  }),
});

const refresh = z.object({
  body: z.object({
    refreshToken: z.string().min(1, "Refresh token is required"),
  }),
});

export const authValidation = {
  register,
  validateInvite,
  login,
  refresh,
  updatePassword,
  requestPasswordReset,
  verifyOtp,
  resetPassword,
};
