import path from "node:path";
import type { MediaDTO } from "./types";

export const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");
export const MAX_MEDIA = 4;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 512 * 1024 * 1024;
export const MEDIA_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};
const SAFE_ID = /^[a-f0-9-]{36}\.(png|jpg|webp|gif|mp4|mov|webm)$/;

export const isVideo = (m: { mime: string }) => m.mime.startsWith("video/");

export function isSafeMediaId(id: unknown): id is string {
  return typeof id === "string" && SAFE_ID.test(id);
}

export function mimeOf(id: string) {
  const ext = id.split(".").pop();
  return Object.keys(MEDIA_TYPES).find((m) => MEDIA_TYPES[m] === ext) ?? "application/octet-stream";
}

export function mediaPath(id: string) {
  if (!isSafeMediaId(id)) throw new Error("Identifiant de média invalide.");
  return path.join(UPLOAD_DIR, id);
}

export function parseMedia(json: string): MediaDTO[] {
  try {
    const list = JSON.parse(json);
    return Array.isArray(list) ? list.filter((m) => m && isSafeMediaId(m.id)) : [];
  } catch {
    return [];
  }
}
