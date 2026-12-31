# Riyada Alkhalij

Order management backend: manager/employee accounts, invite-based registration, OTP password reset, and order CRUD with filtering/pagination. Rewrite of the legacy Express backend.

## Technology Stack

Node.js 20+, TypeScript (ESM/NodeNext), Express 5, MongoDB 6+ / Mongoose 8, Zod 4, JWT, Pino, Nodemailer (Gmail SMTP), Vitest + Supertest + mongodb-memory-server. Swagger UI (swagger-ui-express)

## Installation

```bash
npm install
cp .env.example .env
# edit .env — JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required (min 16 chars)
```

## Environment Variables

See `.env.example`. Required: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`. Optional: `NODEMAILER_USER`/`NODEMAILER_PASS` (email features), `BASE_URL` (invite links), `CORS_ORIGIN`, `BCRYPT_SALT_ROUNDS`.

## Running

```bash
npm run dev      # development (tsx watch)
npm run build && npm start   # production
```

## Testing

```bash
npm run typecheck
npm run lint
npm run test     # first run downloads a mongod binary (mongodb-memory-server)
```

## API Overview

Base path: `/v1.0.0/apis`. Envelope: `{ success, statusCode, message, data }`.

## API Documentation

Interactive docs: **`/docs`** (Swagger UI). Raw spec: **`/openapi.json`** (OpenAPI 3.1).
Both are unmetered by the rate limiter. Request-body schemas are generated from the
live Zod validators, so they cannot drift from runtime validation.

### Auth

- POST `/auth/register` (requires inviteToken)
- POST `/auth/login` → `{ accessToken, refreshToken, user }`
- POST `/auth/refresh` (body `{ refreshToken }`) → rotated `{ accessToken, refreshToken, user }`
- PATCH `/auth/password` (auth) → `{ accessToken, refreshToken }`
- POST `/auth/forgot-password/request`
- POST `/auth/forgot-password/verify`
- POST `/auth/forgot-password/reset`

Refresh tokens expire in 7d (`JWT_REFRESH_EXPIRES_IN`). Password/role changes invalidate all previously issued access and refresh tokens.

OTP requests are limited to 5 per 15 min per IP; re-requests within 60s per email are silently skipped (the previous OTP stays valid). Verify attempts: 10 per 15 min per IP, 5 per OTP. Managers cannot change their own role or delete their own account.

### Users (legacy-compatible paths)

- POST `/users/sendRegistrationInvite/:email` (MANAGER)
- POST `/users/register`, POST `/users/login`
- PATCH `/users/updatePassword` (auth)
- POST `/users/findUserForForgotPassword`, POST `/users/verifyOtpForForgotPassword`, PATCH `/users/forgotPassword`
- GET `/users/getAllEmployees` (MANAGER)
- PATCH `/users/updateUserRole` (MANAGER)
- DELETE `/users/deleteUser?userId=...` (MANAGER)

### Orders (auth required; both roles)

- POST `/order/createOrder`
- GET `/order/getAllOrders?searchTerm=&orderStatus=&employeeMail=&page=&limit=&sortBy=&sortOrder=`
- PATCH `/order/updateOrder/:id` (partial nested `monthlyInstallment` supported)
- DELETE `/order/deleteOrder/:id`

## Project Structure

`src/config` env/logger/db · `src/common` middleware/utils/errors · `src/modules/{auth,users,orders}` router→controller→service→model · `src/routes` root router · `src/tests` unit/integration.

See AI_CONTEXT.md, DECISIONS.md, MIGRATION.md, AI_WORKLOG.md for architecture and history.
