import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { validate } from "../../common/middleware/validate.js";
import { ordersController } from "./orders.controller.js";
import { ordersValidation } from "./orders.validation.js";

// Both MANAGER and EMPLOYEE may access orders, but employees are scoped to
// their own orders in the service layer.
export const ordersRouter = Router();

ordersRouter.post(
  "/createOrder",
  authenticate,
  validate(ordersValidation.create),
  ordersController.createOrder,
);
ordersRouter.get(
  "/getAllOrders",
  authenticate,
  validate(ordersValidation.list),
  ordersController.getAllOrders,
);
ordersRouter.get(
  "/dashboard",
  authenticate,
  validate(ordersValidation.dashboard),
  ordersController.dashboard,
);
ordersRouter.patch(
  "/updateOrder/:id",
  authenticate,
  validate(ordersValidation.update),
  ordersController.updateOrder,
);
ordersRouter.delete(
  "/deleteOrder/:id",
  authenticate,
  validate(ordersValidation.remove),
  ordersController.deleteOrder,
);
