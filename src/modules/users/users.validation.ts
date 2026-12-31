import { z } from "zod";
import { objectIdSchema } from "../../common/utils/object-id.js";
import { authValidation } from "../auth/auth.validation.js";

const userId = objectIdSchema("Invalid user id");

const sendInvite = z.object({
  params: z.object({ email: z.email("Valid email is required") }),
});

const updateUserRole = z.object({
  body: z.object({
    userId,
    role: z.enum(["MANAGER", "EMPLOYEE"]),
  }),
});

const updateUserAccess = z.object({
  body: z.object({
    userId,
    hasAccess: z.boolean(),
  }),
});

const deleteUser = z.object({
  query: z.object({ userId }),
});

const updateMe = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Name cannot be empty").optional(),
    contactNumber: z.string().trim().min(1).optional(),
    imageUrl: z.union([z.url(), z.literal("")]).optional(),
  }),
});

export const usersValidation = {
  updateMe,
  sendInvite,
  register: authValidation.register,
  login: authValidation.login,
  updatePassword: authValidation.updatePassword,
  requestPasswordReset: authValidation.requestPasswordReset,
  verifyOtp: authValidation.verifyOtp,
  resetPassword: authValidation.resetPassword,
  updateUserRole,
  updateUserAccess,
  deleteUser,
};
