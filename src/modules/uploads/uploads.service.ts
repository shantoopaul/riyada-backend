import { v2 as cloudinary } from "cloudinary";
import { ApiError } from "../../common/errors/ApiError.js";
import { env } from "../../config/env.js";

const configureCloudinary = (): void => {
  if (
    !env.CLOUDINARY_CLOUD_NAME ||
    !env.CLOUDINARY_API_KEY ||
    !env.CLOUDINARY_API_SECRET
  ) {
    throw new ApiError(500, "Image service is not configured");
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
};

export const uploadImage = async (
  buffer: Buffer,
  folder = "riyada-alkhalij",
): Promise<{ url: string }> => {
  configureCloudinary();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(
            new ApiError(
              502,
              error?.message ?? "Image upload failed. Please try again.",
            ),
          );
          return;
        }
        resolve({ url: result.secure_url });
      },
    );
    stream.end(buffer);
  });
};
