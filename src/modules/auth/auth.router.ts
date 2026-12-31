import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import {
  otpVerifyLimiter,
  passwordResetRequestLimiter,
} from "../../common/middleware/rate-limit.js";
import { validate } from "../../common/middleware/validate.js";
import { authController } from "./auth.controller.js";
import { authValidation } from "./auth.validation.js";

export const authRouter = Router();

authRouter.post(
  "/register",
  validate(authValidation.register),
  authController.register,
);
authRouter.get(
  "/invite",
  validate(authValidation.validateInvite),
  authController.validateInvite,
);
authRouter.post("/login", validate(authValidation.login), authController.login);
authRouter.post(
  "/refresh",
  validate(authValidation.refresh),
  authController.refresh,
);
authRouter.patch(
  "/password",
  authenticate,
  validate(authValidation.updatePassword),
  authController.updatePassword,
);
authRouter.post(
  "/forgot-password/request",
  passwordResetRequestLimiter,
  validate(authValidation.requestPasswordReset),
  authController.requestPasswordReset,
);
authRouter.post(
  "/forgot-password/verify",
  otpVerifyLimiter,
  validate(authValidation.verifyOtp),
  authController.verifyPasswordResetOtp,
);
authRouter.post(
  "/forgot-password/reset",
  validate(authValidation.resetPassword),
  authController.resetPassword,
);
