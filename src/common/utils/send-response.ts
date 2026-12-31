import type { Response } from "express";

export type ResponsePayload<T> = {
  success?: boolean;
  statusCode: number;
  message?: string | null;
  data: T;
};

export const sendResponse = <T>(
  res: Response,
  payload: ResponsePayload<T>,
): void => {
  res.status(payload.statusCode).json({
    success: payload.success ?? true,
    statusCode: payload.statusCode,
    message: payload.message ?? null,
    data: payload.data ?? null,
  });
};
