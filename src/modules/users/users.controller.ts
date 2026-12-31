import type { Request, Response } from "express";
import { catchAsync } from "../../common/utils/catch-async.js";
import { sendResponse } from "../../common/utils/send-response.js";
import { AuthService } from "../auth/auth.service.js";
import { UsersService } from "./users.service.js";
import type { UserRole } from "./users.types.js";

const sendRegisterRequestMail = catchAsync(
  async (req: Request, res: Response) => {
    const result = await AuthService.sendInvite(String(req.params.email));

    sendResponse(res, {
      statusCode: 200,
      message: "Registration Mail Sent",
      data: result,
    });
  },
);

const userRegister = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.register(req.body);

  sendResponse(res, {
    statusCode: 201,
    message: "Registration Successful",
    data: result,
  });
});

const userLogin = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.login(req.body);

  sendResponse(res, {
    statusCode: 200,
    message: "Login Successful",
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

const findUserForForgotPassword = catchAsync(
  async (req: Request, res: Response) => {
    const result = await AuthService.requestPasswordReset(req.body);

    sendResponse(res, {
      statusCode: 200,
      message: "OTP request processed",
      data: result,
    });
  },
);

const verifyOtpForForgotPassword = catchAsync(
  async (req: Request, res: Response) => {
    const result = await AuthService.verifyPasswordResetOtp(req.body);

    sendResponse(res, {
      statusCode: 200,
      message: "OTP verified successfully",
      data: result,
    });
  },
);

const forgotPassword = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.resetPassword(req.body);

  sendResponse(res, {
    statusCode: 200,
    message: "Password updated successfully",
    data: result,
  });
});

const getAllEmployees = catchAsync(async (_req: Request, res: Response) => {
  const result = await UsersService.getAllEmployees();

  sendResponse(res, {
    statusCode: 200,
    message: "Employees Fetched",
    data: result,
  });
});

const getMe = catchAsync(async (req: Request, res: Response) => {
  const result = await UsersService.getMe(req.user!.id);
  sendResponse(res, {
    statusCode: 200,
    message: "Profile Fetched",
    data: result,
  });
});

const updateMe = catchAsync(async (req: Request, res: Response) => {
  const result = await UsersService.updateMe(req.user!.id, req.body);
  sendResponse(res, {
    statusCode: 200,
    message: "Profile Updated",
    data: result,
  });
});

const updateUserRole = catchAsync(async (req: Request, res: Response) => {
  const { userId, role } = req.body as { userId: string; role: UserRole };
  const result = await UsersService.updateUserRole(req.user!.id, userId, role);
  sendResponse(res, {
    statusCode: 200,
    message: "User Role Updated",
    data: result,
  });
});

const updateUserAccess = catchAsync(async (req: Request, res: Response) => {
  const { userId, hasAccess } = req.body as {
    userId: string;
    hasAccess: boolean;
  };
  const result = await UsersService.updateUserAccess(
    req.user!.id,
    userId,
    hasAccess,
  );
  sendResponse(res, {
    statusCode: 200,
    message: "User Access Updated",
    data: result,
  });
});

const deleteUser = catchAsync(async (req: Request, res: Response) => {
  const result = await UsersService.deleteUser(
    req.user!.id,
    String(req.query.userId),
  );

  sendResponse(res, {
    statusCode: 200,
    message: "User Deleted",
    data: result,
  });
});

export const usersController = {
  sendRegisterRequestMail,
  userRegister,
  userLogin,
  updatePassword,
  findUserForForgotPassword,
  verifyOtpForForgotPassword,
  forgotPassword,
  getAllEmployees,
  getMe,
  updateMe,
  updateUserRole,
  updateUserAccess,
  deleteUser,
};
