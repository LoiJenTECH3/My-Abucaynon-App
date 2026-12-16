import type { PhotoUploadAuth, ReportLocation } from "@abucaynon/shared";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { z } from "zod";

/** A photo picked on this phone, already compressed and ready to upload. */
export type LocalPhoto = { key: string; uri: string; width: number; height: number };

const LONG_EDGE = 1280;
const JPEG_QUALITY = 0.7;

/**
 * Shrinks a picked photo to about 1280px on the long edge and re-saves it as a
 * JPEG at 70%, so it uploads on a weak connection. Re-encoding also drops the
 * photo's EXIF data (camera details and GPS), which then never leaves the phone.
 */
export async function compressPhoto(asset: { uri: string; width: number; height: number }): Promise<LocalPhoto> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > LONG_EDGE) {
    context.resize(asset.width >= asset.height ? { width: LONG_EDGE } : { height: LONG_EDGE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return { key: saved.uri, uri: saved.uri, width: saved.width, height: saved.height };
}

/** "11/1,14/1,3000/100" (degrees, minutes, seconds as rationals) or a plain number. */
function coordinate(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value.trim()) return null;
  const plain = Number(value);
  if (Number.isFinite(plain)) return plain;
  const parts = value.split(",").map((part) => {
    const [num, den] = part.split("/").map(Number);
    return den ? num / den : num;
  });
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return parts[0] + parts[1] / 60 + parts[2] / 3600;
}

/**
 * Where a photo was taken, read from its EXIF GPS tags (best effort: iOS nests
 * them under "{GPS}", Android uses flat GPSLatitude / GPSLatitudeRef keys).
 * Returns null when the photo has no usable location.
 */
export function exifLocation(exif: Record<string, unknown> | null | undefined): ReportLocation | null {
  if (!exif) return null;
  const nested = exif["{GPS}"];
  const gps = nested && typeof nested === "object" ? (nested as Record<string, unknown>) : exif;
  let lat = coordinate(gps.Latitude ?? gps.GPSLatitude);
  let lng = coordinate(gps.Longitude ?? gps.GPSLongitude);
  if (lat === null || lng === null) return null;
  if (String(gps.LatitudeRef ?? gps.GPSLatitudeRef ?? "N").toUpperCase().startsWith("S")) lat = -Math.abs(lat);
  if (String(gps.LongitudeRef ?? gps.GPSLongitudeRef ?? "E").toUpperCase().startsWith("W")) lng = -Math.abs(lng);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { latitude: lat, longitude: lng, accuracyM: null };
}

/** ImageKit rejected or never received the upload. `retryable` is false for 4xx answers. */
export class UploadError extends Error {
  constructor(readonly retryable: boolean) {
    super("UPLOAD_FAILED");
  }
}

const uploadResponseSchema = z.object({ fileId: z.string().min(1) });
const UPLOAD_TIMEOUT_MS = 60_000;

/**
 * Uploads one photo straight to ImageKit, using the short-lived parameters the
 * API signed. Private by default; only announcement images are public (the API
 * checks this too). Returns ImageKit's fileId.
 */
export async function uploadToImageKit(auth: PhotoUploadAuth, photo: LocalPhoto, { privateFile = true } = {}): Promise<string> {
  const form = new FormData();
  // React Native's FormData takes a { uri, name, type } object for a file part.
  form.append("file", { uri: photo.uri, name: auth.fileName, type: "image/jpeg" } as unknown as Blob);
  form.append("fileName", auth.fileName);
  form.append("publicKey", auth.publicKey);
  form.append("signature", auth.signature);
  form.append("expire", String(auth.expire));
  form.append("token", auth.token);
  form.append("folder", auth.folder);
  form.append("isPrivateFile", String(privateFile));
  form.append("useUniqueFileName", "true");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(auth.uploadUrl, { method: "POST", body: form, signal: controller.signal });
  } catch {
    throw new UploadError(true);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new UploadError(res.status >= 500 || res.status === 408 || res.status === 429);
  const parsed = uploadResponseSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new UploadError(false);
  return parsed.data.fileId;
}

/** Runs `task` up to `attempts` times, waiting 1s, 2s, 4s… between tries, while `canRetry(error)`. */
export async function withRetry<T>(
  task: () => Promise<T>,
  canRetry: (error: unknown) => boolean,
  attempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= attempts || !canRetry(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
    }
  }
}
