import bcrypt from "bcryptjs";
import { env } from "../../config/env.js";

export const hashPassword = (password: string): Promise<string> =>
  bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

export const comparePassword = (
  password: string,
  passwordHash: string,
): Promise<boolean> => bcrypt.compare(password, passwordHash);
