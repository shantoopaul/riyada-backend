import type { ErrorRequestHandler } from "express";
import type { Error as MongooseError } from "mongoose";
import { ZodError } from "zod";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { ApiError } from "./ApiError.js";

export type ErrorMessage = { path: string | number; message: string };

type NormalizedError = {
  statusCode: number;
  message: string;
  errorMessages: ErrorMessage[];
};

type DuplicateKeyError = { keyValue?: Record<string, unknown> };

function fromZod(error: ZodError): NormalizedError {
  return {
    statusCode: 400,
    message: "Validation Error",
    errorMessages: error.issues.map((issue) => ({
      path: issue.path.length ? String(issue.path[issue.path.length - 1]) : "",
      message: issue.message,
    })),
  };
}

function fromMongooseValidation(
  error: MongooseError.ValidationError,
): NormalizedError {
  return {
    statusCode: 400,
    message: "Validation Error",
    errorMessages: Object.values(error.errors ?? {}).map((e) => ({
      path: e?.path ?? "",
      message: e?.message ?? "",
    })),
  };
}

function fromCast(error: MongooseError.CastError): NormalizedError {
  return {
    statusCode: 400,
    message: "Invalid ID",
    errorMessages: [
      { path: error.path ?? "", message: `Invalid _id: '${error.value}'` },
    ],
  };
}

function fromDuplicate(error: DuplicateKeyError): NormalizedError {
  const key = Object.keys(error.keyValue ?? {})[0] ?? "";
  const value = key ? error.keyValue?.[key] : undefined;
  return {
    statusCode: 409,
    message: "Duplicate Key Error",
    errorMessages: [
      {
        path: key,
        message: `Duplicate key error: '${key}' with value '${value}'`,
      },
    ],
  };
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let normalized: NormalizedError;
  let known = true;

  if (err instanceof ApiError) {
    normalized = {
      statusCode: err.statusCode,
      message: err.message,
      errorMessages: err.message ? [{ path: "", message: err.message }] : [],
    };
  } else if (err instanceof ZodError) {
    normalized = fromZod(err);
  } else if (err?.name === "ValidationError") {
    normalized = fromMongooseValidation(err as MongooseError.ValidationError);
  } else if (err?.name === "CastError") {
    normalized = fromCast(err as MongooseError.CastError);
  } else if (err?.name === "MongoServerError" && err?.code === 11000) {
    normalized = fromDuplicate(err as DuplicateKeyError);
  } else if (err?.name === "MulterError") {
    normalized = {
      statusCode: 400,
      message: err.message || "Invalid file upload",
      errorMessages: [{ path: "image", message: err.message || "Invalid file upload" }],
    };
  } else if (err instanceof Error) {
    normalized = {
      statusCode: 500,
      message: err.message || "Internal Server Error",
      errorMessages: err.message ? [{ path: "", message: err.message }] : [],
    };
  } else {
    known = false;
    normalized = {
      statusCode: 500,
      message: "Internal Server Error",
      errorMessages: [],
    };
  }

  logger.error(
    { err, statusCode: normalized.statusCode, known },
    "Request failed",
  );

  res.status(normalized.statusCode).json({
    success: false,
    statusCode: normalized.statusCode,
    message: normalized.message,
    errorMessages: normalized.errorMessages,
    ...(env.NODE_ENV === "production" ? {} : { stack: (err as Error)?.stack }),
  });
};
