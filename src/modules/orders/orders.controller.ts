import type { Request, Response } from "express";
import { catchAsync } from "../../common/utils/catch-async.js";
import { sendResponse } from "../../common/utils/send-response.js";
import { OrdersService } from "./orders.service.js";
import type {
  Actor,
  CreateOrderInput,
  DashboardQuery,
  OrderListQuery,
  UpdateOrderInput,
} from "./orders.types.js";

const actorOf = (req: Request): Actor => req.user as Actor;

const createOrder = catchAsync(async (req: Request, res: Response) => {
  const result = await OrdersService.createOrder(
    actorOf(req),
    req.body as CreateOrderInput,
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Order Created",
    data: result,
  });
});

const getAllOrders = catchAsync(async (req: Request, res: Response) => {
  const { searchTerm, orderStatus, employee, employeeMail, ...options } =
    req.query as OrderListQuery;
  const result = await OrdersService.getAllOrders(
    actorOf(req),
    {
      searchTerm,
      orderStatus,
      employee,
      employeeMail,
    },
    options,
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Order's Retrieved",
    data: result,
  });
});

const dashboard = catchAsync(async (req: Request, res: Response) => {
  const result = await OrdersService.getDashboard(
    actorOf(req),
    req.query as DashboardQuery,
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Dashboard Retrieved",
    data: result,
  });
});

const updateOrder = catchAsync(async (req: Request, res: Response) => {
  const result = await OrdersService.updateOrder(
    actorOf(req),
    String(req.params.id),
    req.body as UpdateOrderInput,
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Order Updated",
    data: result,
  });
});

const deleteOrder = catchAsync(async (req: Request, res: Response) => {
  const result = await OrdersService.deleteOrder(
    actorOf(req),
    String(req.params.id),
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Order Deleted",
    data: result,
  });
});

export const ordersController = {
  createOrder,
  getAllOrders,
  dashboard,
  updateOrder,
  deleteOrder,
};
