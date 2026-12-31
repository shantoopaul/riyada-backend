import { z } from "zod";

/** Shared Mongo ObjectId schema for params/body/query (24 hex chars). */
export const objectIdSchema = (message = "Invalid id") =>
  z.string().regex(/^[0-9a-fA-F]{24}$/, message);
