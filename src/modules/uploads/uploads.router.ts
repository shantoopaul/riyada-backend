import { Router } from "express";
import multer from "multer";
import { ApiError } from "../../common/errors/ApiError.js";
import { authenticate } from "../../common/middleware/authenticate.js";
import { uploadsController } from "./uploads.controller.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!file.mimetype.startsWith("image/")) {
      callback(new ApiError(400, "Only image files are allowed"));
      return;
    }
    callback(null, true);
  },
});

export const uploadsRouter = Router();

uploadsRouter.post(
  "/image",
  authenticate,
  upload.single("image"),
  uploadsController.upload,
);
