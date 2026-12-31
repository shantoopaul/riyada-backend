import { Router } from "express";
import { authRouter } from "../modules/auth/auth.router.js";
import { usersRouter } from "../modules/users/users.router.js";
import { ordersRouter } from "../modules/orders/orders.router.js";
import { uploadsRouter } from "../modules/uploads/uploads.router.js";

/**
 * /v1.0.0/apis — root router.
 * "/order" (singular) preserved from legacy paths.
 */
export const apiRouter = Router();
apiRouter.use("/auth", authRouter);
apiRouter.use("/users", usersRouter);
apiRouter.use("/order", ordersRouter);
apiRouter.use("/upload", uploadsRouter);
