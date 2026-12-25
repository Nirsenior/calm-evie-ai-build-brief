import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

// Private media storage on disk under MEDIA_DIR. Files are NEVER served from a
// public bucket — they are read back only through an authenticated route that
// checks household ownership (brief §8).

const MEDIA_LIMITS = {
  video: 50 * 1024 * 1024, // 50MB (brief §4E MVP limit)
  audio: 15 * 1024 * 1024,
  image: 10 * 1024 * 1024,
};

function mediaDir(): string {
  return path.resolve(process.env.MEDIA_DIR || "./storage/media");
}

export function limitFor(purpose: string): number {
  if (purpose.includes("video")) return MEDIA_LIMITS.video;
  if (purpose.includes("audio")) return MEDIA_LIMITS.audio;
  return MEDIA_LIMITS.image;
}

export async function saveMedia(householdId: string, bytes: Buffer, mimeType: string): Promise<string> {
  const dir = path.join(mediaDir(), householdId);
  await fs.mkdir(dir, { recursive: true });
  const ext = extFromMime(mimeType);
  const key = `${householdId}/${randomUUID()}${ext}`;
  await fs.writeFile(path.join(mediaDir(), key), bytes);
  return key;
}

export async function readMedia(storageKey: string): Promise<Buffer> {
  // Guard against path traversal: key must be relative, no "..".
  if (storageKey.includes("..") || path.isAbsolute(storageKey)) {
    throw new Error("invalid storage key");
  }
  return fs.readFile(path.join(mediaDir(), storageKey));
}

export async function deleteMedia(storageKey: string): Promise<void> {
  if (storageKey.includes("..") || path.isAbsolute(storageKey)) return;
  try {
    await fs.unlink(path.join(mediaDir(), storageKey));
  } catch {
    // already gone — fine
  }
}

function extFromMime(mime: string): string {
  if (mime.includes("webm")) return ".webm";
  if (mime.includes("mp4")) return ".mp4";
  if (mime.includes("quicktime") || mime.includes("mov")) return ".mov";
  if (mime.includes("wav")) return ".wav";
  if (mime.includes("mpeg") || mime.includes("mp3")) return ".mp3";
  if (mime.includes("ogg")) return ".ogg";
  if (mime.includes("jpeg") || mime.includes("jpg")) return ".jpg";
  if (mime.includes("png")) return ".png";
  return ".bin";
}

export function isAllowedMime(purpose: string, mime: string): boolean {
  if (purpose === "incident_video") return mime.startsWith("video/") || mime.startsWith("audio/");
  if (purpose === "summary_audio") return mime.startsWith("audio/") || mime.startsWith("video/");
  if (purpose === "dog_photo") return mime.startsWith("image/");
  return false;
}
