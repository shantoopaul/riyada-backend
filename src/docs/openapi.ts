import { z, type ZodType } from "zod";
import { objectIdSchema } from "../common/utils/object-id.js";
import { authValidation } from "../modules/auth/auth.validation.js";
import {
  ORDERS_SEARCHABLE_FIELDS,
  ORDERS_SORTABLE_FIELDS,
} from "../modules/orders/orders.constants.js";
import { ORDER_STATUSES } from "../modules/orders/orders.types.js";
import { ordersValidation } from "../modules/orders/orders.validation.js";
import { USER_ROLES } from "../modules/users/users.types.js";
import { usersValidation } from "../modules/users/users.validation.js";

/**
 * OpenAPI 3.1 document. Request bodies are derived from the live Zod
 * validators; response envelopes are described by hand.
 * Keep in sync with routers — openapi.test.ts checks the route inventory.
 */

type Json = Record<string, unknown>;

const API = "/v1.0.0/apis";

const toSchema = (schema: ZodType): Json => {
  const json = z.toJSONSchema(schema, { io: "input" }) as Json;
  delete json.$schema;
  return json;
};

const schemaRef = (name: string): Json => ({
  $ref: `#/components/schemas/${name}`,
});
const responseRef = (name: string): Json => ({
  $ref: `#/components/responses/${name}`,
});
const body = (name: string): Json => ({
  required: true,
  content: { "application/json": { schema: schemaRef(name) } },
});
const bearer: Json[] = [{ bearerAuth: [] }];

const ok = (data: Json, description: string, statusCode = 200): Json => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          success: { type: "boolean", enum: [true] },
          statusCode: { type: "integer", enum: [statusCode] },
          message: { type: ["string", "null"] },
          data,
        },
        required: ["success", "statusCode", "message", "data"],
      },
    },
  },
});

const err = (statusCode: number, description: string, message: string): Json => ({
  description,
  content: {
    "application/json": {
      schema: schemaRef("ErrorEnvelope"),
      example: {
        success: false,
        statusCode,
        message,
        errorMessages: [{ path: "", message }],
      },
    },
  },
});

const pathParam = (name: string, schema: Json, description: string): Json => ({
  name,
  in: "path",
  required: true,
  schema,
  description,
});
const queryParam = (
  name: string,
  schema: Json,
  description: string,
  required = false,
): Json => ({ name, in: "query", required, schema, description });

const objectIdParam = toSchema(objectIdSchema());
const nullData: Json = { type: "null" };

// ---------------------------------------------------------------- schemas

const PublicUser: Json = {
  type: "object",
  properties: {
    id: { type: "string" },
    serial: {
      type: "integer",
      description:
        "Sequential employee number starting at 1. Kept contiguous after deletions.",
    },
    imageUrl: { type: "string" },
    name: { type: "string" },
    role: { type: "string", enum: [...USER_ROLES] },
    hiredAt: { type: "string", description: "YYYY-MM-DD" },
    email: { type: "string", format: "email" },
    contactNumber: { type: "string" },
    hasAccess: {
      type: "boolean",
      description:
        "Whether the account may use the site. New employees start false until a manager grants access; managers are always true.",
    },
  },
  required: [
    "id",
    "serial",
    "imageUrl",
    "name",
    "role",
    "hiredAt",
    "email",
    "contactNumber",
    "hasAccess",
  ],
};

const AuthSession: Json = {
  type: "object",
  properties: {
    accessToken: { type: "string" },
    refreshToken: { type: "string" },
    user: schemaRef("PublicUser"),
  },
  required: ["accessToken", "refreshToken", "user"],
};

const TokenPair: Json = {
  type: "object",
  properties: { accessToken: { type: "string" }, refreshToken: { type: "string" } },
  required: ["accessToken", "refreshToken"],
};

const Order: Json = {
  type: "object",
  properties: {
    id: { type: "string" },
    submissionId: { type: "integer" },
    clientName: { type: "string" },
    contactNumber: { type: "string" },
    city: { type: "string" },
    createdAt: { type: "string", description: "YYYY-MM-DD" },
    status: { type: "string", enum: [...ORDER_STATUSES] },
    handledBy: {
      type: "string",
      description: "Handler name. Included only for MANAGER responses.",
    },
  },
  required: [
    "id",
    "submissionId",
    "clientName",
    "contactNumber",
    "city",
    "createdAt",
    "status",
  ],
};

const OrderStatusCounts: Json = {
  type: "object",
  properties: Object.fromEntries(
    ["all", "new", "processing", "completed", "canceled"].map((key) => [
      key,
      { type: "integer", minimum: 0 },
    ]),
  ),
  required: ["all", "new", "processing", "completed", "canceled"],
};

const OrderList: Json = {
  type: "object",
  properties: {
    meta: {
      type: "object",
      properties: {
        page: { type: "integer" },
        limit: { type: "integer" },
        total: { type: "integer" },
      },
      required: ["page", "limit", "total"],
    },
    statusCounts: schemaRef("OrderStatusCounts"),
    data: { type: "array", items: schemaRef("Order") },
  },
  required: ["meta", "statusCounts", "data"],
};

const EmployeeWithOrderCounts: Json = {
  allOf: [
    schemaRef("PublicUser"),
    {
      type: "object",
      properties: {
        orderCounts: {
          type: "object",
          properties: {
            total: { type: "integer" },
            new: { type: "integer" },
            processing: { type: "integer" },
            completed: { type: "integer" },
            canceled: { type: "integer" },
          },
          required: ["total", "new", "processing", "completed", "canceled"],
        },
      },
      required: ["orderCounts"],
    },
  ],
};

const Dashboard: Json = {
  type: "object",
  properties: {
    today: { type: "string" },
    period: { type: "string", enum: ["WEEK", "MONTH", "QUARTER", "YEAR"] },
    counts: schemaRef("OrderStatusCounts"),
    buckets: {
      type: "array",
      items: {
        type: "object",
        properties: {
          from: { type: "string" },
          to: { type: "string" },
          label: { type: "string" },
          title: { type: "string" },
          count: { type: "integer" },
        },
        required: ["from", "to", "label", "title", "count"],
      },
    },
    oldestOpen: { type: "array", items: schemaRef("Order") },
    workload: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          total: { type: "integer" },
          counts: {
            type: "object",
            properties: Object.fromEntries(
              ["new", "processing", "completed", "canceled"].map((key) => [
                key,
                { type: "integer" },
              ]),
            ),
            required: ["new", "processing", "completed", "canceled"],
          },
        },
        required: ["id", "name", "total", "counts"],
      },
    },
  },
  required: ["today", "period", "counts", "buckets", "oldestOpen"],
};

const ErrorEnvelope: Json = {
  type: "object",
  properties: {
    success: { type: "boolean", enum: [false] },
    statusCode: { type: "integer" },
    message: { type: "string" },
    errorMessages: {
      type: "array",
      items: {
        type: "object",
        properties: { path: { type: "string" }, message: { type: "string" } },
        required: ["path", "message"],
      },
    },
    stack: { type: "string" },
  },
  required: ["success", "statusCode", "message", "errorMessages"],
};

const schemas: Json = {
  RegisterRequest: toSchema(authValidation.register.shape.body),
  LoginRequest: toSchema(authValidation.login.shape.body),
  RefreshRequest: toSchema(authValidation.refresh.shape.body),
  UpdatePasswordRequest: toSchema(authValidation.updatePassword.shape.body),
  RequestOtpRequest: toSchema(authValidation.requestPasswordReset.shape.body),
  VerifyOtpRequest: toSchema(authValidation.verifyOtp.shape.body),
  ResetPasswordRequest: toSchema(authValidation.resetPassword.shape.body),
  UpdateMeRequest: toSchema(usersValidation.updateMe.shape.body),
  UpdateUserRoleRequest: toSchema(usersValidation.updateUserRole.shape.body),
  UpdateUserAccessRequest: toSchema(usersValidation.updateUserAccess.shape.body),
  CreateOrderRequest: toSchema(ordersValidation.create.shape.body),
  UpdateOrderRequest: toSchema(ordersValidation.update.shape.body),
  PublicUser,
  AuthSession,
  TokenPair,
  Order,
  OrderStatusCounts,
  OrderList,
  EmployeeWithOrderCounts,
  Dashboard,
  UploadResult: {
    type: "object",
    properties: { url: { type: "string", format: "uri" } },
    required: ["url"],
  },
  OtpRequestResult: {
    type: "object",
    properties: { message: { type: "string" } },
    required: ["message"],
  },
  ResetTokenResult: {
    type: "object",
    properties: { resetToken: { type: "string" } },
    required: ["resetToken"],
  },
  ErrorEnvelope,
};

// ------------------------------------------------------- shared operations

const registerOp: Json = {
  tags: ["Auth"],
  summary: "Register with an invite token",
  description:
    "Requires the signed inviteToken emailed by a manager; its email must match `email`. Each email has one active invite: sending a new invite invalidates the previous link. The link is single-use and expires 7 days after it was sent: once the account is created the link stops working, even if the account is later deleted. A new invite must be sent to register again. New accounts always get role EMPLOYEE with hasAccess=false and no session is issued: a manager must grant access before the employee can log in.",
  requestBody: body("RegisterRequest"),
  responses: {
    "201": ok(schemaRef("PublicUser"), "Account created; waiting for manager access approval", 201),
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "409": responseRef("Conflict"),
  },
};

const validateInviteOp: Json = {
  tags: ["Auth"],
  summary: "Check an invite link",
  description:
    "Returns the invited email when the token is valid, unused and the latest link sent to that email. Used, expired, superseded or malformed links return 401.",
  parameters: [
    queryParam("token", { type: "string" }, "Signed invite token", true),
  ],
  responses: {
    "200": ok(
      {
        type: "object",
        properties: { email: { type: "string", format: "email" } },
        required: ["email"],
      },
      "Invite is valid",
    ),
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
  },
};

const loginOp: Json = {
  tags: ["Auth"],
  summary: "Log in",
  requestBody: body("LoginRequest"),
  responses: {
    "200": ok(schemaRef("AuthSession"), "Tokens issued"),
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "403": err(
      403,
      "Account exists but an employee has no site access yet",
      "Account access is not enabled. Contact a manager to activate your account.",
    ),
  },
};

const updatePasswordOp: Json = {
  tags: ["Auth"],
  summary: "Change password (authenticated)",
  description:
    "Rejects reuse of the current password and bumps tokenVersion. Returns a fresh token pair.",
  security: bearer,
  requestBody: body("UpdatePasswordRequest"),
  responses: {
    "200": ok(schemaRef("TokenPair"), "Password changed, tokens reissued"),
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "404": responseRef("NotFound"),
  },
};

const requestOtpOp: Json = {
  tags: ["Auth"],
  summary: "Request a password-reset OTP",
  description:
    "Always returns the same generic message whether or not the account exists. Re-requests within 60s are silently skipped.",
  requestBody: body("RequestOtpRequest"),
  responses: {
    "200": ok(schemaRef("OtpRequestResult"), "Request processed"),
    "400": responseRef("BadRequest"),
    "429": responseRef("TooManyRequests"),
    "500": responseRef("InternalServerError"),
  },
};

const verifyOtpOp: Json = {
  tags: ["Auth"],
  summary: "Verify the OTP",
  description: "6 digits, 10-minute expiry, max 5 attempts. Returns a reset token.",
  requestBody: body("VerifyOtpRequest"),
  responses: {
    "200": ok(schemaRef("ResetTokenResult"), "OTP accepted"),
    "400": responseRef("BadRequest"),
    "429": responseRef("TooManyRequests"),
  },
};

const resetPasswordOp: Json = {
  tags: ["Auth"],
  summary: "Reset password with the reset token",
  requestBody: body("ResetPasswordRequest"),
  responses: {
    "200": ok(nullData, "Password reset"),
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
  },
};

const alias = (op: Json, authPath: string): Json => ({
  ...op,
  tags: ["Users"],
  description: `Legacy alias of \`${authPath}\`. Identical contract.`,
});

// ------------------------------------------------------------------ paths

const paths: Json = {
  "/health": {
    get: {
      tags: ["System"],
      summary: "Liveness probe",
      responses: {
        "200": ok(
          {
            type: "object",
            properties: { uptime: { type: "number" }, env: { type: "string" } },
            required: ["uptime", "env"],
          },
          "Service is up",
        ),
      },
    },
  },

  [`${API}/auth/register`]: { post: registerOp },
  [`${API}/auth/invite`]: { get: validateInviteOp },
  [`${API}/auth/login`]: { post: loginOp },
  [`${API}/auth/refresh`]: {
    post: {
      tags: ["Auth"],
      summary: "Rotate access + refresh tokens",
      requestBody: body("RefreshRequest"),
      responses: {
        "200": ok(schemaRef("AuthSession"), "Tokens rotated"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
      },
    },
  },
  [`${API}/auth/password`]: { patch: updatePasswordOp },
  [`${API}/auth/forgot-password/request`]: { post: requestOtpOp },
  [`${API}/auth/forgot-password/verify`]: { post: verifyOtpOp },
  [`${API}/auth/forgot-password/reset`]: { post: resetPasswordOp },

  [`${API}/users/sendRegistrationInvite/{email}`]: {
    post: {
      tags: ["Users"],
      summary: "Email a registration invite (MANAGER)",
      security: bearer,
      parameters: [
        pathParam("email", { type: "string", format: "email" }, "Invitee email"),
      ],
      responses: {
        "200": ok(nullData, "Invite sent"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
        "403": responseRef("Forbidden"),
        "409": responseRef("Conflict"),
        "500": responseRef("InternalServerError"),
      },
    },
  },
  [`${API}/users/register`]: { post: alias(registerOp, "POST /auth/register") },
  [`${API}/users/login`]: { post: alias(loginOp, "POST /auth/login") },
  [`${API}/users/updatePassword`]: {
    patch: alias(updatePasswordOp, "PATCH /auth/password"),
  },
  [`${API}/users/findUserForForgotPassword`]: {
    post: alias(requestOtpOp, "POST /auth/forgot-password/request"),
  },
  [`${API}/users/verifyOtpForForgotPassword`]: {
    post: alias(verifyOtpOp, "POST /auth/forgot-password/verify"),
  },
  [`${API}/users/forgotPassword`]: {
    patch: alias(resetPasswordOp, "POST /auth/forgot-password/reset"),
  },
  [`${API}/users/me`]: {
    get: {
      tags: ["Users"],
      summary: "Get the signed-in user's profile",
      security: bearer,
      responses: {
        "200": ok(schemaRef("PublicUser"), "Profile fetched"),
        "401": responseRef("Unauthorized"),
      },
    },
    patch: {
      tags: ["Users"],
      summary: "Update the signed-in user's profile",
      security: bearer,
      requestBody: body("UpdateMeRequest"),
      responses: {
        "200": ok(schemaRef("PublicUser"), "Profile updated"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
      },
    },
  },
  [`${API}/users/getAllEmployees`]: {
    get: {
      tags: ["Users"],
      summary: "List accounts with order counts (MANAGER)",
      security: bearer,
      responses: {
        "200": ok(
          { type: "array", items: schemaRef("EmployeeWithOrderCounts") },
          "Accounts fetched",
        ),
        "401": responseRef("Unauthorized"),
        "403": responseRef("Forbidden"),
      },
    },
  },
  [`${API}/users/updateUserRole`]: {
    patch: {
      tags: ["Users"],
      summary: "Change another user's role (MANAGER)",
      security: bearer,
      requestBody: body("UpdateUserRoleRequest"),
      responses: {
        "200": ok(schemaRef("PublicUser"), "Role updated"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
        "403": responseRef("Forbidden"),
        "404": responseRef("NotFound"),
      },
    },
  },
  [`${API}/users/updateUserAccess`]: {
    patch: {
      tags: ["Users"],
      summary: "Grant or revoke an employee's site access (MANAGER)",
      description:
        "Toggles hasAccess for an employee. Revoking access bumps tokenVersion, ending all active sessions immediately. Managers cannot be changed.",
      security: bearer,
      requestBody: body("UpdateUserAccessRequest"),
      responses: {
        "200": ok(schemaRef("PublicUser"), "Access updated"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
        "403": responseRef("Forbidden"),
        "404": responseRef("NotFound"),
      },
    },
  },
  [`${API}/users/deleteUser`]: {
    delete: {
      tags: ["Users"],
      summary: "Delete a user (MANAGER)",
      security: bearer,
      parameters: [queryParam("userId", objectIdParam, "Target user id", true)],
      responses: {
        "200": ok(nullData, "User deleted"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
        "403": responseRef("Forbidden"),
        "404": responseRef("NotFound"),
      },
    },
  },

  [`${API}/order/createOrder`]: {
    post: {
      tags: ["Orders"],
      summary: "Create an order",
      description:
        "Returns 200 with the Order DTO. Employees are always assigned to their own email; managers may pass employeeMail, otherwise they own it. submissionId is auto-generated and kept contiguous starting at 1, including after deletions.",
      security: bearer,
      requestBody: body("CreateOrderRequest"),
      responses: {
        "200": ok(schemaRef("Order"), "Order created"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
      },
    },
  },
  [`${API}/order/getAllOrders`]: {
    get: {
      tags: ["Orders"],
      summary: "List orders (filters + pagination)",
      description:
        "Employees only see their own orders. `statusCounts` ignores the orderStatus filter so tabs can show all counts. Search matches normalized Arabic text, name, contactNumber, city and submissionId.",
      security: bearer,
      parameters: [
        queryParam(
          "searchTerm",
          { type: "string" },
          `Search across: ${ORDERS_SEARCHABLE_FIELDS.join(", ")}.`,
        ),
        queryParam(
          "orderStatus",
          { type: "string", enum: [...ORDER_STATUSES] },
          "Exact status match",
        ),
        queryParam("employee", objectIdParam, "Employee user id (MANAGER only)"),
        queryParam("employeeMail", { type: "string", format: "email" }, "Employee email (MANAGER only)"),
        queryParam("page", { type: "integer", minimum: 1, default: 1 }, "Page"),
        queryParam(
          "limit",
          { type: "integer", minimum: 1, maximum: 100, default: 10 },
          "Page size",
        ),
        queryParam(
          "sortBy",
          { type: "string", default: "createdAt" },
          `One of: ${ORDERS_SORTABLE_FIELDS.join(", ")}.`,
        ),
        queryParam("sortOrder", { type: "string", enum: ["asc", "desc"] }, "Sort direction"),
      ],
      responses: {
        "200": ok(schemaRef("OrderList"), "Orders fetched"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
      },
    },
  },
  [`${API}/order/dashboard`]: {
    get: {
      tags: ["Orders"],
      summary: "Dashboard aggregates for the selected period",
      description:
        "Returns status counts and creation-over-time buckets for the current period, oldest open orders from all periods, and (for managers without an employee filter) employee workload.",
      security: bearer,
      parameters: [
        queryParam(
          "period",
          { type: "string", enum: ["WEEK", "MONTH", "QUARTER", "YEAR"], default: "QUARTER" },
          "Period ending today (Riyadh time)",
        ),
        queryParam("employee", objectIdParam, "Employee user id (MANAGER only)"),
      ],
      responses: {
        "200": ok(schemaRef("Dashboard"), "Dashboard fetched"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
        "404": responseRef("NotFound"),
      },
    },
  },
  [`${API}/order/updateOrder/{id}`]: {
    patch: {
      tags: ["Orders"],
      summary: "Update an order",
      description:
        "Partial update of customer name, mobile, city, status or (for managers) assigned employee. Employees may update only their own orders.",
      security: bearer,
      parameters: [pathParam("id", objectIdParam, "Order id")],
      requestBody: body("UpdateOrderRequest"),
      responses: {
        "200": ok(schemaRef("Order"), "Order updated"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
        "403": responseRef("Forbidden"),
        "404": responseRef("NotFound"),
      },
    },
  },
  [`${API}/order/deleteOrder/{id}`]: {
    delete: {
      tags: ["Orders"],
      summary: "Delete an order",
      security: bearer,
      parameters: [pathParam("id", objectIdParam, "Order id")],
      responses: {
        "200": ok(schemaRef("Order"), "The removed order"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
        "403": responseRef("Forbidden"),
        "404": responseRef("NotFound"),
      },
    },
  },

  [`${API}/upload/image`]: {
    post: {
      tags: ["Uploads"],
      summary: "Upload an image to Cloudinary",
      description: "Multipart form upload. Field name: `image`. Max 5 MB, images only.",
      security: bearer,
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              properties: { image: { type: "string", format: "binary" } },
              required: ["image"],
            },
          },
        },
      },
      responses: {
        "200": ok(schemaRef("UploadResult"), "Image uploaded"),
        "400": responseRef("BadRequest"),
        "401": responseRef("Unauthorized"),
        "500": responseRef("InternalServerError"),
      },
    },
  },
};

// --------------------------------------------------------------- document

export const openApiDocument: Json = {
  openapi: "3.1.0",
  info: {
    title: "Riyada Alkhalij API",
    version: "0.2.0",
    description: [
      "Order management backend for Riyada Alkhalij.",
      "Every response uses the envelope `{ success, statusCode, message, data }`.",
      "Auth uses `Authorization: Bearer <accessToken>`; password, role and access-revocation changes bump `tokenVersion`.",
    ].join("\n"),
  },
  servers: [{ url: "/", description: "Same origin as this documentation" }],
  tags: [
    { name: "Auth", description: "Registration, login, tokens, password reset" },
    { name: "Users", description: "Profile, legacy aliases, manager administration" },
    { name: "Orders", description: "Role-scoped order CRUD and dashboard" },
    { name: "Uploads", description: "Cloudinary image uploads" },
    { name: "System", description: "Health" },
  ],
  paths,
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas,
    responses: {
      BadRequest: err(400, "Validation failed", "Validation Error"),
      Unauthorized: err(401, "Missing, invalid or expired credentials", "Invalid or expired token"),
      Forbidden: err(403, "Role is not permitted", "Forbidden"),
      NotFound: err(404, "Resource does not exist", "Not found"),
      Conflict: err(409, "Resource already exists", "Email already exists"),
      TooManyRequests: err(429, "Rate limit exceeded", "Too many requests, please try again later."),
      InternalServerError: err(500, "Unexpected server error", "Image service is not configured"),
    },
  },
};
