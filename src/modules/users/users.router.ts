import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import {
  otpVerifyLimiter,
  passwordResetRequestLimiter,
} from "../../common/middleware/rate-limit.js";
import { validate } from "../../common/middleware/validate.js";
import { usersController } from "./users.controller.js";
import { usersValidation } from "./users.validation.js";

export const usersRouter = Router();

usersRouter.post(
  "/sendRegistrationInvite/:email",
  authenticate,
  authorize("MANAGER"),
  validate(usersValidation.sendInvite),
  usersController.sendRegisterRequestMail,
);
usersRouter.post(
  "/register",
  validate(usersValidation.register),
  usersController.userRegister,
);
usersRouter.post(
  "/login",
  validate(usersValidation.login),
  usersController.userLogin,
);
usersRouter.patch(
  "/updatePassword",
  authenticate,
  validate(usersValidation.updatePassword),
  usersController.updatePassword,
);
usersRouter.post(
  "/findUserForForgotPassword",
  passwordResetRequestLimiter,
  validate(usersValidation.requestPasswordReset),
  usersController.findUserForForgotPassword,
);
usersRouter.post(
  "/verifyOtpForForgotPassword",
  otpVerifyLimiter,
  validate(usersValidation.verifyOtp),
  usersController.verifyOtpForForgotPassword,
);
usersRouter.patch(
  "/forgotPassword",
  validate(usersValidation.resetPassword),
  usersController.forgotPassword,
);
usersRouter.get("/me", authenticate, usersController.getMe);
usersRouter.patch(
  "/me",
  authenticate,
  validate(usersValidation.updateMe),
  usersController.updateMe,
);
usersRouter.get(
  "/getAllEmployees",
  authenticate,
  authorize("MANAGER"),
  usersController.getAllEmployees,
);
usersRouter.patch(
  "/updateUserRole",
  authenticate,
  authorize("MANAGER"),
  validate(usersValidation.updateUserRole),
  usersController.updateUserRole,
);
usersRouter.patch(
  "/updateUserAccess",
  authenticate,
  authorize("MANAGER"),
  validate(usersValidation.updateUserAccess),
  usersController.updateUserAccess,
);
usersRouter.delete(
  "/deleteUser",
  authenticate,
  authorize("MANAGER"),
  validate(usersValidation.deleteUser),
  usersController.deleteUser,
);
