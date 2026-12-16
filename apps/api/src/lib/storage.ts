import ImageKit from "@imagekit/nodejs";

import { ERROR_CODES, REPORT_RULES } from "@abucaynon/shared";

import { AppError, errors } from "./errors";

/** What the API needs from file storage. Production uses ImageKit; tests pass a fake. */
export type PhotoStorage = {
  configured: boolean;
  /** Short-lived parameters the app uses to upload ONE file straight to storage. */
  uploadAuth(): { uploadUrl: string; publicKey: string; token: string; expire: number; signature: string };
  /** Facts about an uploaded file, straight from storage (never trusted from the app). */
  getFile(fileId: string): Promise<StoredFile | null>;
  deleteFile(fileId: string): Promise<void>;
  /** Signed URL for a private file, resized for weak connections. */
  signedUrl(filePath: string, width: number): string;
};

export type StoredFile = {
  fileId: string;
  filePath: string;
  isPrivateFile: boolean;
  mime: string | null;
  size: number;
  width: number | null;
  height: number | null;
};

/** Upload parameters stay valid for 10 minutes; signed view URLs for 5 (AGENTS.md: short expiry). */
const UPLOAD_AUTH_SECONDS = 10 * 60;
const SIGNED_URL_SECONDS = 5 * 60;
const UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload";

export const storageUnavailable = () =>
  new AppError(503, ERROR_CODES.SERVICE_UNAVAILABLE, "errors.photosUnavailable");

const notConfigured: PhotoStorage = {
  configured: false,
  uploadAuth: () => {
    throw storageUnavailable();
  },
  getFile: () => Promise.reject(storageUnavailable()),
  deleteFile: () => Promise.reject(storageUnavailable()),
  signedUrl: () => {
    throw storageUnavailable();
  },
};

/**
 * A photo the app uploaded straight to ImageKit, checked with ImageKit itself
 * (never trusted from the app): private, inside `folder`, an allowed image
 * type, not too big. A file that fails is deleted and refused.
 */
export async function checkPrivatePhoto(storage: PhotoStorage, fileId: string, folder: string): Promise<StoredFile> {
  if (!storage.configured) throw storageUnavailable();
  const file = await storage.getFile(fileId);
  if (!file) throw errors.validation({ fields: { fileId: "errors.photoInvalid" } });
  const bad =
    !file.isPrivateFile ||
    !file.filePath.startsWith(`${folder}/`) ||
    !file.mime ||
    !(REPORT_RULES.photoMimeTypes as readonly string[]).includes(file.mime) ||
    file.size > REPORT_RULES.photoMaxBytes;
  if (bad) {
    await storage.deleteFile(file.fileId);
    throw errors.validation({ fields: { fileId: "errors.photoInvalid" } });
  }
  return file;
}

/** ImageKit from IMAGEKIT_* env vars, or a stub that answers 503 until they are set. */
export function createImageKitStorage(env: {
  privateKey?: string;
  publicKey?: string;
  urlEndpoint?: string;
}): PhotoStorage {
  const { privateKey, publicKey, urlEndpoint } = env;
  if (!privateKey || !publicKey || !urlEndpoint) return notConfigured;
  const client = new ImageKit({ privateKey });

  return {
    configured: true,
    uploadAuth: () => {
      // The SDK takes `expire` as an absolute Unix time (seconds).
      const auth = client.helper.getAuthenticationParameters(undefined, Math.floor(Date.now() / 1000) + UPLOAD_AUTH_SECONDS);
      return { uploadUrl: UPLOAD_URL, publicKey, ...auth };
    },
    getFile: async (fileId) => {
      try {
        const f = await client.files.get(fileId);
        if (!f.fileId || !f.filePath) return null;
        return {
          fileId: f.fileId,
          filePath: f.filePath,
          isPrivateFile: f.isPrivateFile === true,
          mime: f.mime ?? null,
          size: f.size ?? 0,
          width: f.width ?? null,
          height: f.height ?? null,
        };
      } catch (err) {
        if (err instanceof ImageKit.NotFoundError) return null;
        throw err;
      }
    },
    deleteFile: async (fileId) => {
      try {
        await client.files.delete(fileId);
      } catch (err) {
        if (!(err instanceof ImageKit.NotFoundError)) throw err;
      }
    },
    signedUrl: (filePath, width) =>
      client.helper.buildSrc({
        urlEndpoint,
        src: filePath,
        transformation: [{ width, quality: 70, format: "auto" }],
        expiresIn: SIGNED_URL_SECONDS,
      }),
  };
}
