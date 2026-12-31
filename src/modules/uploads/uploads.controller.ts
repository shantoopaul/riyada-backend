import type { Request, Response } from "express";
import { ApiError } from "../../common/errors/ApiError.js";
import { catchAsync } from "../../common/utils/catch-async.js";
import { sendResponse } from "../../common/utils/send-response.js";
import { uploadImage } from "./uploads.service.js";

const upload = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new ApiError(400, "An image file is required");
  }
  const result = await uploadImage(req.file.buffer);
  sendResponse(res, {
    statusCode: 200,
    message: "Image Uploaded",
    data: result,
  });
});

export const uploadsController = { upload };
