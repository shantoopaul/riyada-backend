import type { Request, Response } from "express";
import { catchAsync } from "../../common/utils/catch-async.js";
import { sendResponse } from "../../common/utils/send-response.js";
import { AuthService } from "./auth.service.js";

const register = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.register(req.body);

  sendResponse(res, {
    statusCode: 201,
    message: "Registration Successful. Account is waiting for manager approval.",
    data: result,
  });
});

const validateInvite = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.validateInvite(String(req.query.token ?? ""));

  sendResponse(res, {
    statusCode: 200,
    message: "Invite is valid",
    data: result,
  });
});

const login = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.login(req.body);

  sendResponse(res, {
    statusCode: 200,
    message: "Login Successful",
    data: result,
  });
});

const refresh = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.refresh(req.body);
  sendResponse(res, {
    statusCode: 200,
    message: "Token Refreshed",
    data: result,
  });
});

const updatePassword = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.updatePassword(req.user!.id, req.body);

  sendResponse(res, {
    statusCode: 200,
    message: "Password updated successfully",
    data: result,
  });
});

const requestPasswordReset = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.requestPasswordReset(req.body);

  sendResponse(res, {
    statusCode: 200,
    message: "OTP request processed",
    data: result,
  });
});

const verifyPasswordResetOtp = catchAsync(
  async (req: Request, res: Response) => {
    const result = await AuthService.verifyPasswordResetOtp(req.body);

    sendResponse(res, {
      statusCode: 200,
      message: "OTP verified successfully",
      data: result,
    });
  },
);

const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.resetPassword(req.body);

  sendResponse(res, {
    statusCode: 200,
    message: "Password updated successfully",
    data: result,
  });
});

export const authController = {
  register,
  validateInvite,
  login,
  refresh,
  updatePassword,
  requestPasswordReset,
  verifyPasswordResetOtp,
  resetPassword,
};
