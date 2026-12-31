import nodemailer from "nodemailer";
import type { Transporter, SendMailOptions } from "nodemailer";

import { env } from "../../config/env.js";
import { ApiError } from "../errors/ApiError.js";

let transporter: Transporter | null = null;

const getTransporter = (): Transporter => {
  if (!env.NODEMAILER_USER || !env.NODEMAILER_PASS) {
    throw new ApiError(500, "Email service is not configured");
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: env.NODEMAILER_USER,
        pass: env.NODEMAILER_PASS,
      },
    });
  }

  return transporter;
};

export const sendMail = async (options: SendMailOptions): Promise<void> => {
  await getTransporter().sendMail(options);
};
