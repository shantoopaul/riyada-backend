import type { RequestHandler } from "express";
import { ApiError } from "../errors/ApiError.js";
import type { UserRole } from "../../modules/users/users.types.js";

export const authorize =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "Forbidden"));
    }

    next();
  };
