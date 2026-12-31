export const ORDER_STATUSES = [
  "NEW",
  "PROCESSING",
  "COMPLETED",
  "CANCELED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface IOrder {
  name: string;
  contactNumber: string;
  city: string;
  submissionId: number;
  orderStatus: OrderStatus;
  employeeMail: string;
  searchText: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Frontend-shaped create payload. */
export type CreateOrderInput = {
  clientName: string;
  contactNumber: string;
  city?: string;
  status?: OrderStatus;
  employeeMail?: string;
};

/** Frontend-shaped partial update payload. */
export type UpdateOrderInput = Partial<CreateOrderInput>;

export type OrderFilters = {
  searchTerm?: string;
  orderStatus?: OrderStatus;
  employee?: string;
  employeeMail?: string;
};

export type OrderListQuery = OrderFilters & {
  page?: string | number;
  limit?: string | number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
};

export type OrderDTO = {
  id: string;
  submissionId: number;
  clientName: string;
  contactNumber: string;
  city: string;
  createdAt: string;
  status: OrderStatus;
  handledBy?: string;
};

export type OrderStatusCounts = {
  all: number;
  new: number;
  processing: number;
  completed: number;
  canceled: number;
};

export type OrderListResponse = {
  meta: { page: number; limit: number; total: number };
  statusCounts: OrderStatusCounts;
  data: OrderDTO[];
};

export type DashboardPeriod = "WEEK" | "MONTH" | "QUARTER" | "YEAR";

export type DashboardQuery = {
  period?: DashboardPeriod;
  employee?: string;
};

export type DashboardBucket = {
  from: string;
  to: string;
  label: string;
  title: string;
  count: number;
};

export type DashboardWorkload = {
  id: string;
  name: string;
  total: number;
  counts: {
    new: number;
    processing: number;
    completed: number;
    canceled: number;
  };
};

export type DashboardResponse = {
  today: string;
  period: DashboardPeriod;
  counts: OrderStatusCounts;
  buckets: DashboardBucket[];
  oldestOpen: OrderDTO[];
  workload?: DashboardWorkload[];
};

export type Actor = {
  id: string;
  email: string;
  role: "MANAGER" | "EMPLOYEE";
};
