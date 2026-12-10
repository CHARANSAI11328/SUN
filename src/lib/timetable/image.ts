import type { PreparedTimetableImage } from "./types";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export function validateImage(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Choose a JPG, PNG or WebP image. HEIC and PDF need conversion first.";
  if (file.size > MAX_IMAGE_BYTES)
    return "This image is larger than 10 MB. Choose a smaller image.";
  if (!file.size) return "This file is empty. Choose another image.";
  return null;
}
/** Crop coordinates refer to the rotated image. Output is capped at 3200px on its longest side. */
export async function prepareImage(
  original: File,
  rotation: PreparedTimetableImage["rotation"],
  crop: PreparedTimetableImage["crop"],
): Promise<PreparedTimetableImage> {
  const bitmap = await createImageBitmap(original);
  try {
    if (bitmap.width * bitmap.height > 40_000_000)
      throw new Error(
        "This image is too large to prepare safely. Please resize it below 40 megapixels.",
      );
    const turned = rotation === 90 || rotation === 270;
    const rw = turned ? bitmap.height : bitmap.width,
      rh = turned ? bitmap.width : bitmap.height;
    const scale = Math.min(
      1,
      3200 / Math.max(rw * crop.width, rh * crop.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(rw * crop.width * scale));
    canvas.height = Math.max(1, Math.round(rh * crop.height * scale));
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error(
        "Your browser could not prepare the image. Try another browser or enter your timetable manually.",
      );
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.scale(scale, scale);
    context.translate(-crop.x * rw, -crop.y * rh);
    context.translate(rw / 2, rh / 2);
    context.rotate((rotation * Math.PI) / 180);
    context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) =>
          b
            ? resolve(b)
            : reject(new Error("Image preparation failed. Please try again.")),
        "image/jpeg",
        0.94,
      ),
    );
    return {
      original,
      blob,
      width: canvas.width,
      height: canvas.height,
      rotation,
      crop,
      mimeType: "image/jpeg",
    };
  } finally {
    bitmap.close();
  }
}
