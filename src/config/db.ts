import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";

const isProd = env.NODE_ENV === "production";

mongoose.set("autoIndex", !isProd);   // stop building 10 indexes on every cold start
mongoose.set("bufferCommands", false); // fail fast instead of silently hanging 10s
mongoose.set("strictQuery", true);

const opts: mongoose.ConnectOptions = {
  maxPoolSize: 5,              // per instance, not per app — 100 × N instances kills Atlas M0
  minPoolSize: 0,
  maxIdleTimeMS: 30_000,       // drop sockets before Atlas/NAT silently kills them
  connectTimeoutMS: 10_000,
  serverSelectionTimeoutMS: 5_000,
  socketTimeoutMS: 45_000,
  family: 4,                   // Vercel has no IPv6 egress; skip AAAA lookups
};

// globalThis survives module re-evaluation inside the same instance
const cache = globalThis as typeof globalThis & { __mongo?: Promise<typeof mongoose> };

export function connectDB(): Promise<typeof mongoose> {
  if (!cache.__mongo) {
    cache.__mongo = mongoose.connect(env.DATABASE_URL, opts)
      .then((m) => { logger.info("MongoDB connected"); return m; })
      .catch((err) => {
        cache.__mongo = undefined; // allow retry on next request
        logger.fatal({ err }, "MongoDB connection failed");
        throw err;
      });
  }
  return cache.__mongo;
}

export async function ensureDBConnection(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  await connectDB();
}

export async function disconnectDB(): Promise<void> {
  cache.__mongo = undefined;
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
}