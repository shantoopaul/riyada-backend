export const USER_ROLES = ["MANAGER", "EMPLOYEE"] as const;

/** Shown when an employee does not have site access yet (or it was revoked). */
export const ACCESS_PENDING_MESSAGE =
  "Account access is not enabled. Contact a manager to activate your account.";

export type UserRole = (typeof USER_ROLES)[number];

export interface IUser {
  userName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  contactNumber: string;
  imageUrl: string;
  serial: number;
  /** Employees need this enabled by a manager before they can use the site. */
  hasAccess: boolean;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicUser = {
  id: string;
  serial: number;
  imageUrl: string;
  name: string;
  role: UserRole;
  /** YYYY-MM-DD */
  hiredAt: string;
  email: string;
  contactNumber: string;
  hasAccess: boolean;
};

export type EmployeeOrderCounts = {
  total: number;
  new: number;
  processing: number;
  completed: number;
  canceled: number;
};

export type EmployeeWithOrderCounts = PublicUser & {
  orderCounts: EmployeeOrderCounts;
};
