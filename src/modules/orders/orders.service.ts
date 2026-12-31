import type { FilterQuery } from "mongoose";
import { ApiError } from "../../common/errors/ApiError.js";
import { calculatePagination } from "../../common/utils/pagination.js";
import { renumberOrders } from "../../common/utils/renumber.js";
import {
  formatDateOnly,
  normalizeForSearch,
  todayInRiyadh,
} from "../../common/utils/text.js";
import { User } from "../users/users.model.js";
import { ORDERS_SORTABLE_FIELDS } from "./orders.constants.js";
import { Order } from "./orders.model.js";
import type {
  Actor,
  CreateOrderInput,
  DashboardBucket,
  DashboardPeriod,
  DashboardQuery,
  DashboardResponse,
  DashboardWorkload,
  IOrder,
  OrderDTO,
  OrderFilters,
  OrderListResponse,
  OrderStatus,
  OrderStatusCounts,
  UpdateOrderInput,
} from "./orders.types.js";
import type { PaginationOptions } from "../../common/utils/pagination.js";
import type { Types } from "mongoose";

type OrderLike = IOrder & { _id: Types.ObjectId };

const MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

// Legacy passed raw user input into $regex; escape it (ReDoS / pattern injection).
const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const emptyCounts = (): OrderStatusCounts => ({
  all: 0,
  new: 0,
  processing: 0,
  completed: 0,
  canceled: 0,
});

const addStatusCount = (counts: OrderStatusCounts, status: OrderStatus) => {
  counts.all += 1;
  switch (status) {
    case "NEW":
      counts.new += 1;
      break;
    case "PROCESSING":
      counts.processing += 1;
      break;
    case "COMPLETED":
      counts.completed += 1;
      break;
    case "CANCELED":
      counts.canceled += 1;
      break;
  }
};

const resolveHandlerNames = async (
  orders: OrderLike[],
): Promise<Map<string, string>> => {
  const emails = [...new Set(orders.map((order) => order.employeeMail))];
  if (emails.length === 0) return new Map();
  const users = await User.find({ email: { $in: emails } })
    .select("email userName")
    .lean();
  return new Map(users.map((user) => [user.email, user.userName]));
};

const toOrderDTO = (
  order: OrderLike,
  names: Map<string, string>,
  isManager: boolean,
): OrderDTO => {
  const dto: OrderDTO = {
    id: order._id.toString(),
    submissionId: order.submissionId,
    clientName: order.name,
    contactNumber: order.contactNumber,
    city: order.city ?? "",
    createdAt: formatDateOnly(order.createdAt),
    status: order.orderStatus,
  };
  if (isManager) {
    dto.handledBy = names.get(order.employeeMail) ?? order.employeeMail;
  }
  return dto;
};

const toDTO = async (order: OrderLike, actor: Actor): Promise<OrderDTO> => {
  const names = await resolveHandlerNames([order]);
  return toOrderDTO(order, names, actor.role === "MANAGER");
};

const toDTOList = async (
  orders: OrderLike[],
  actor: Actor,
): Promise<OrderDTO[]> => {
  const names = await resolveHandlerNames(orders);
  return orders.map((order) =>
    toOrderDTO(order, names, actor.role === "MANAGER"),
  );
};

const assertCanAccessOrder = (actor: Actor, order: OrderLike): void => {
  if (
    actor.role !== "MANAGER" &&
    order.employeeMail.toLowerCase() !== actor.email.toLowerCase()
  ) {
    throw new ApiError(403, "You do not have access to this order");
  }
};

const resolveEmployeeMail = async (employeeId: string): Promise<string> => {
  const user = await User.findById(employeeId).select("email").lean();
  if (!user) throw new ApiError(404, "Employee not found");
  return user.email.toLowerCase();
};

const buildScopeWhere = async (
  actor: Actor,
  filters: Pick<OrderFilters, "employee" | "employeeMail">,
): Promise<FilterQuery<IOrder>> => {
  if (actor.role !== "MANAGER") {
    return { employeeMail: actor.email.toLowerCase() };
  }
  if (filters.employee) {
    return { employeeMail: await resolveEmployeeMail(filters.employee) };
  }
  if (filters.employeeMail) {
    return { employeeMail: filters.employeeMail.toLowerCase() };
  }
  return {};
};

const mergeAnd = (
  conditions: FilterQuery<IOrder>[],
): FilterQuery<IOrder> =>
  conditions.length === 0
    ? {}
    : conditions.length === 1
      ? (conditions[0] as FilterQuery<IOrder>)
      : { $and: conditions };

const buildCommonConditions = async (
  actor: Actor,
  filters: OrderFilters,
): Promise<FilterQuery<IOrder>[]> => {
  const conditions: FilterQuery<IOrder>[] = [];
  const scope = await buildScopeWhere(actor, filters);
  if (Object.keys(scope).length > 0) conditions.push(scope);

  if (filters.searchTerm?.trim()) {
    const term = normalizeForSearch(filters.searchTerm);
    if (term) {
      conditions.push({
        searchText: { $regex: escapeRegex(term), $options: "i" },
      });
    }
  }
  return conditions;
};

const createOrder = async (
  actor: Actor,
  payload: CreateOrderInput,
): Promise<OrderDTO> => {
  const employeeMail =
    actor.role === "EMPLOYEE"
      ? actor.email.toLowerCase()
      : (payload.employeeMail ?? actor.email).toLowerCase();

  const order = await Order.create({
    name: payload.clientName,
    contactNumber: payload.contactNumber,
    city: payload.city ?? "",
    orderStatus: payload.status ?? "NEW",
    employeeMail,
  });

  return toDTO(order as unknown as OrderLike, actor);
};

const getAllOrders = async (
  actor: Actor,
  filters: OrderFilters,
  options: PaginationOptions,
): Promise<OrderListResponse> => {
  const conditions = await buildCommonConditions(actor, filters);
  const nonStatusWhere = mergeAnd(conditions);
  const where: FilterQuery<IOrder> = filters.orderStatus
    ? mergeAnd([...conditions, { orderStatus: filters.orderStatus }])
    : nonStatusWhere;

  const { page, limit, skip, sortBy, sortOrder } = calculatePagination(
    options,
    ORDERS_SORTABLE_FIELDS,
  );

  const [rows, total, grouped] = await Promise.all([
    Order.find(where)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
    Order.countDocuments(where),
    Order.aggregate<{ _id: OrderStatus; count: number }>([
      { $match: nonStatusWhere },
      { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
    ]),
  ]);

  const statusCounts = emptyCounts();
  for (const row of grouped) {
    switch (row._id) {
      case "NEW":
        statusCounts.new = row.count;
        break;
      case "PROCESSING":
        statusCounts.processing = row.count;
        break;
      case "COMPLETED":
        statusCounts.completed = row.count;
        break;
      case "CANCELED":
        statusCounts.canceled = row.count;
        break;
    }
    statusCounts.all += row.count;
  }

  const data = await toDTOList(rows as unknown as OrderLike[], actor);

  return { meta: { page, limit, total }, statusCounts, data };
};

const updateOrder = async (
  actor: Actor,
  orderId: string,
  payload: UpdateOrderInput,
): Promise<OrderDTO> => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(404, "Order does not exists!");
  }
  assertCanAccessOrder(actor, order as unknown as OrderLike);

  if (payload.clientName !== undefined) order.name = payload.clientName;
  if (payload.contactNumber !== undefined) {
    order.contactNumber = payload.contactNumber;
  }
  if (payload.city !== undefined) order.city = payload.city;
  if (payload.status !== undefined) order.orderStatus = payload.status;
  if (actor.role === "MANAGER" && payload.employeeMail !== undefined) {
    order.employeeMail = payload.employeeMail.toLowerCase();
  }

  await order.save();
  return toDTO(order as unknown as OrderLike, actor);
};

const deleteOrder = async (actor: Actor, orderId: string): Promise<OrderDTO> => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(404, "Order does not exists!");
  }
  assertCanAccessOrder(actor, order as unknown as OrderLike);
  const dto = await toDTO(order as unknown as OrderLike, actor);
  await order.deleteOne();
  await renumberOrders();
  return dto;
};

// ------------------------------------------------------------- dashboard

const addDays = (date: string, days: number): string => {
  const [year = 1970, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
};

const dayLabel = (date: string): string => {
  const [, month = 1, day = 1] = date.split("-").map(Number);
  return `${day} ${MONTHS[month - 1] ?? ""}`;
};

/** Start of a Riyadh calendar day as a UTC Date (Riyadh is UTC+3). */
const riyadhDayStart = (date: string): Date =>
  new Date(`${date}T00:00:00+03:00`);

type RawBucket = { from: string; to: string; label: string; title: string };

const dayBuckets = (today: string, count: number, size: number): RawBucket[] =>
  Array.from({ length: count }, (_, i) => {
    const to = addDays(today, -(count - 1 - i) * size);
    const from = addDays(to, 1 - size);
    const label = dayLabel(from);
    return {
      from,
      to,
      label,
      title: size === 1 ? label : `${label} إلى ${dayLabel(to)}`,
    };
  });

const monthBuckets = (today: string, count: number): RawBucket[] => {
  const [year = 1970, month = 1] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(Date.UTC(year, month - count + i, 1));
    const end = new Date(Date.UTC(year, month - count + i + 1, 0));
    const endDay = end.toISOString().slice(0, 10);
    const label = MONTHS[start.getUTCMonth()] ?? "";
    return {
      from: start.toISOString().slice(0, 10),
      to: endDay > today ? today : endDay,
      label,
      title: `${label} ${start.getUTCFullYear()}`,
    };
  });
};

const periodBuckets = (period: DashboardPeriod, today: string): RawBucket[] => {
  switch (period) {
    case "WEEK":
      return dayBuckets(today, 7, 1);
    case "MONTH":
      return dayBuckets(today, 4, 7);
    case "QUARTER":
      return dayBuckets(today, 13, 7);
    case "YEAR":
      return monthBuckets(today, 12);
  }
};

const getDashboard = async (
  actor: Actor,
  query: DashboardQuery,
): Promise<DashboardResponse> => {
  const period = query.period ?? "QUARTER";
  const today = todayInRiyadh();
  const rawBuckets = periodBuckets(period, today);
  const firstBucket = rawBuckets[0];
  const from = firstBucket?.from ?? today;

  const conditions: FilterQuery<IOrder>[] = [];
  if (actor.role !== "MANAGER") {
    conditions.push({ employeeMail: actor.email.toLowerCase() });
  } else if (query.employee) {
    conditions.push({ employeeMail: await resolveEmployeeMail(query.employee) });
  }

  const visibleWhere = mergeAnd([
    ...conditions,
    {
      createdAt: {
        $gte: riyadhDayStart(from),
        $lt: riyadhDayStart(addDays(today, 1)),
      },
    },
  ]);

  const [visibleRows, openRows] = await Promise.all([
    Order.find(visibleWhere).lean(),
    Order.find(
      mergeAnd([
        ...conditions,
        { orderStatus: { $in: ["NEW", "PROCESSING"] } },
      ]),
    )
      // Oldest first; _id (which grows with insertion order) breaks same-day ties.
      .sort({ createdAt: 1, _id: 1 })
      .limit(5)
      .lean(),
  ]);

  const visible = visibleRows as unknown as OrderLike[];
  const counts = emptyCounts();

  for (const order of visible) {
    addStatusCount(counts, order.orderStatus);
  }

  const buckets: DashboardBucket[] = rawBuckets.map((bucket) => ({
    ...bucket,
    count: visible.filter((order) => {
      const created = formatDateOnly(order.createdAt);
      return created >= bucket.from && created <= bucket.to;
    }).length,
  }));

  const oldestOpen = await toDTOList(
    openRows as unknown as OrderLike[],
    actor,
  );

  let workload: DashboardWorkload[] | undefined;
  if (actor.role === "MANAGER" && !query.employee) {
    const users = await User.find()
      .select("email userName serial")
      .sort({ serial: 1 })
      .lean();
    workload = users
      .map((user) => {
        const own = visible.filter(
          (order) => order.employeeMail === user.email,
        );
        const rowCounts = emptyCounts();
        for (const order of own) addStatusCount(rowCounts, order.orderStatus);
        return {
          id: (user as typeof user & { _id: Types.ObjectId })._id.toString(),
          name: user.userName,
          total: own.length,
          counts: {
            new: rowCounts.new,
            processing: rowCounts.processing,
            completed: rowCounts.completed,
            canceled: rowCounts.canceled,
          },
        };
      })
      .sort((a, b) => b.total - a.total);
  }

  return {
    today,
    period,
    counts,
    buckets,
    oldestOpen,
    ...(workload ? { workload } : {}),
  };
};

export const OrdersService = {
  createOrder,
  getAllOrders,
  updateOrder,
  deleteOrder,
  getDashboard,
  toOrderDTO,
  resolveHandlerNames,
};
