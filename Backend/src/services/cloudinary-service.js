import { Readable } from "node:stream";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

export function uploadProfilePicture(buffer, userId) {
  if (!process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET) {
    throw new Error("Cloudinary is not configured");
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      public_id: `sanctuary/profiles/${userId}`,
      overwrite: true,
      resource_type: "image",
      transformation: [{
        width: 400,
        height: 400,
        crop: "fill",
        gravity: "face",
        quality: "auto",
        fetch_format: "auto"
      }]
    }, (error, result) => {
      if (error) return reject(error);
      if (!result?.secure_url) return reject(new Error("Cloudinary did not return an image URL"));
      return resolve(result.secure_url);
    });
    Readable.from(buffer).pipe(stream);
  });
}

export async function deleteProfilePicture(userId) {
  if (!process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET) {
    return false;
  }
  try {
    const result = await cloudinary.uploader.destroy(`sanctuary/profiles/${userId}`, {
      resource_type: "image"
    });
    return result.result === "ok";
  } catch (error) {
    console.error("Cloudinary image deletion failed:", error);
    return false;
  }
}
