import { ApiError } from "../../common/errors/ApiError.js";
import { formatDateOnly } from "../../common/utils/text.js";
import { User } from "./users.model.js";
import { renumberUsers } from "../../common/utils/renumber.js";
import mongoose, { type Types } from "mongoose";
import type {
  EmployeeOrderCounts,
  EmployeeWithOrderCounts,
  IUser,
  PublicUser,
  UserRole,
} from "./users.types.js";

// Accepts both hydrated docs and .lean() results.
type UserLike = Pick<
  IUser,
  | "userName"
  | "email"
  | "role"
  | "contactNumber"
  | "imageUrl"
  | "serial"
  | "hasAccess"
  | "createdAt"
  | "updatedAt"
>;

type EmployeeOrderRow = {
  _id: string;
  orders: { status: keyof LegacyStatusCounts; count: number }[];
};

type LegacyStatusCounts = {
  NEW: number;
  PROCESSING: number;
  COMPLETED: number;
  CANCELED: number;
};

export const toPublicUser = (user: UserLike): PublicUser => ({
  id: (user as UserLike & { _id: Types.ObjectId })._id.toString(),
  serial: user.serial,
  imageUrl: user.imageUrl ?? "",
  name: user.userName,
  role: user.role,
  hiredAt: formatDateOnly(user.createdAt),
  email: user.email,
  contactNumber: user.contactNumber,
  hasAccess: user.role === "MANAGER" ? true : Boolean(user.hasAccess),
});

const EMPTY_COUNTS: EmployeeOrderCounts = {
  total: 0,
  new: 0,
  processing: 0,
  completed: 0,
  canceled: 0,
};

const getAllEmployees = async (): Promise<EmployeeWithOrderCounts[]> => {
  const employees = await User.find()
    .select(
      "userName email role contactNumber imageUrl serial hasAccess createdAt updatedAt",
    )
    .sort({ serial: 1 })
    .lean();

  const employeeEmails = employees.map((employee) => employee.email);

  const rawCounts =
    employeeEmails.length > 0
      ? ((await mongoose.connection
          .collection("orders")
          .aggregate([
            {
              $match: {
                employeeMail: { $in: employeeEmails },
              },
            },
            {
              $group: {
                _id: {
                  employeeMail: "$employeeMail",
                  orderStatus: "$orderStatus",
                },
                count: { $sum: 1 },
              },
            },
            {
              $group: {
                _id: "$_id.employeeMail",
                orders: {
                  $push: {
                    status: "$_id.orderStatus",
                    count: "$count",
                  },
                },
              },
            },
          ])
          .toArray()) as EmployeeOrderRow[])
      : [];

  const formattedCounts = rawCounts.reduce(
    (acc: Record<string, EmployeeOrderCounts>, row: EmployeeOrderRow) => {
      const counts: EmployeeOrderCounts = { ...EMPTY_COUNTS };
      for (const order of row.orders ?? []) {
        const count = order.count;
        switch (order.status) {
          case "NEW":
            counts.new = count;
            break;
          case "PROCESSING":
            counts.processing = count;
            break;
          case "COMPLETED":
            counts.completed = count;
            break;
          case "CANCELED":
            counts.canceled = count;
            break;
        }
        counts.total += count;
      }
      acc[row._id] = counts;
      return acc;
    },
    {},
  );

  return employees.map((employee) => ({
    ...toPublicUser(employee),
    orderCounts: formattedCounts[employee.email] ?? { ...EMPTY_COUNTS },
  }));
};

const getMe = async (userId: string): Promise<PublicUser> => {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, "User not found");
  return toPublicUser(user);
};

const updateMe = async (
  userId: string,
  input: { name?: string; contactNumber?: string; imageUrl?: string },
): Promise<PublicUser> => {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, "User not found");

  if (input.name !== undefined) user.userName = input.name.trim();
  if (input.contactNumber !== undefined) {
    user.contactNumber = input.contactNumber.trim();
  }
  if (input.imageUrl !== undefined) user.imageUrl = input.imageUrl.trim();

  await user.save();
  return toPublicUser(user);
};

const updateUserRole = async (
  actorId: string,
  userId: string,
  role: UserRole,
): Promise<PublicUser> => {
  // Mirrors the self-delete guard. The actor is always a MANAGER, so blocking
  // self-demotion makes a zero-manager lockout unreachable (DECISIONS #32).
  if (actorId === userId) {
    throw new ApiError(400, "Managers cannot change their own role");
  }
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  if (user.role !== role) {
    user.role = role;
    if (role === "MANAGER") user.hasAccess = true;
    user.tokenVersion += 1;
    await user.save();
  }
  return toPublicUser(user);
};

const updateUserAccess = async (
  actorId: string,
  userId: string,
  hasAccess: boolean,
): Promise<PublicUser> => {
  if (actorId === userId) {
    throw new ApiError(400, "Managers cannot change their own access");
  }
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  if (user.role === "MANAGER") {
    throw new ApiError(400, "Managers always have access");
  }
  if (user.hasAccess !== hasAccess) {
    user.hasAccess = hasAccess;
    // Revoking access ends every active session immediately.
    if (!hasAccess) user.tokenVersion += 1;
    await user.save();
  }
  return toPublicUser(user);
};

const deleteUser = async (
  managerId: string,
  targetUserId: string,
): Promise<null> => {
  if (managerId === targetUserId) {
    throw new ApiError(400, "Managers cannot delete their own account");
  }

  const user = await User.findById(targetUserId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  await user.deleteOne();
  await renumberUsers();

  return null;
};

export const UsersService = {
  toPublicUser,
  getAllEmployees,
  getMe,
  updateMe,
  updateUserRole,
  updateUserAccess,
  deleteUser,
};
