import type { Request, RequestHandler } from "express";
import type { ZodType } from "zod";

export const validate =
  (schema: ZodType): RequestHandler =>
  async (req, _res, next) => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
        cookies: (req as Request & { cookies?: Record<string, unknown> })
          .cookies,
      });
      next();
    } catch (error) {
      next(error);
    }
  };
