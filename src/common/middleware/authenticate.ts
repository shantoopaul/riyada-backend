import type { RequestHandler } from "express";
import { ApiError } from "../errors/ApiError.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { User } from "../../modules/users/users.model.js";
import { ACCESS_PENDING_MESSAGE } from "../../modules/users/users.types.js";

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      throw new ApiError(401, "Authorization token is missing");
    }

    const token = authorization.slice("Bearer ".length);
    const payload = verifyAccessToken(token);

    const user = await User.findById(payload.sub).select(
      "email role tokenVersion hasAccess",
    );

    if (!user) {
      throw new ApiError(401, "Invalid token");
    }

    if (user.tokenVersion !== payload.tokenVersion) {
      throw new ApiError(401, "Token is no longer valid");
    }

    if (user.role !== "MANAGER" && !user.hasAccess) {
      throw new ApiError(403, ACCESS_PENDING_MESSAGE);
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};
