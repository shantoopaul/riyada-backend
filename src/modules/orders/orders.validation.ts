import { z } from "zod";
import { ORDER_STATUSES } from "./orders.types.js";
import { objectIdSchema } from "../../common/utils/object-id.js";

const objectId = objectIdSchema("Invalid order id");

const orderBodyFields = {
  clientName: z.string().trim().min(1, "Client name is required"),
  contactNumber: z.string().trim().min(1, "Contact number is required"),
  city: z.string().trim().optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  employeeMail: z.email("Valid employee email is required").optional(),
};

const create = z.object({ body: z.object(orderBodyFields) });

const update = z.object({
  params: z.object({ id: objectId }),
  body: z.object(orderBodyFields).partial(),
});

const list = z.object({
  query: z.object({
    searchTerm: z.string().optional(),
    orderStatus: z.enum(ORDER_STATUSES).optional(),
    employee: objectIdSchema("Invalid employee id").optional(),
    employeeMail: z.email().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sortBy: z.string().optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
  }),
});

const remove = z.object({ params: z.object({ id: objectId }) });

const dashboard = z.object({
  query: z.object({
    period: z.enum(["WEEK", "MONTH", "QUARTER", "YEAR"]).optional(),
    employee: objectIdSchema("Invalid employee id").optional(),
  }),
});

export const ordersValidation = {
  create,
  update,
  list,
  remove,
  dashboard,
};
