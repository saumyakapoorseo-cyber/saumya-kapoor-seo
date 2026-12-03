import fs from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

const storageDir = path.resolve(process.env.MEDIA_STORAGE_DIR || "./uploads");
const useBlob = () => {
  const provider = process.env.MEDIA_STORAGE_PROVIDER;
  const isProduction = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
  // A local override is useful for development, but deployment media must never
  // silently fall back to an instance's temporary filesystem.
  if (provider === "local" && !isProduction) return false;
  if (provider === "vercel-blob") return true;
  if (process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID)) return true;
  return isProduction;
};

/** Store sanitized WebP bytes in private Vercel Blob; local disk is development-only. */
export async function storeMedia(key: string, bytes: Buffer, contentType = "image/webp"): Promise<string> {
  if (useBlob()) {
    const blob = await put(key, bytes, {
      access: "private",
      addRandomSuffix: false,
      contentType,
      cacheControlMaxAge: 60 * 60 * 24 * 30,
    });
    return blob.pathname;
  }
  if (process.env.NODE_ENV === "production" || process.env.VERCEL === "1") {
    throw new Error("Connect a private Vercel Blob store (OIDC) or configure BLOB_READ_WRITE_TOKEN for media storage on Vercel");
  }
  await fs.mkdir(storageDir, { recursive: true, mode: 0o750 });
  await fs.writeFile(path.join(storageDir, path.basename(key)), bytes, { flag: "wx", mode: 0o640 });
  return path.basename(key);
}

export async function readMedia(key: string): Promise<Buffer | null> {
  if (useBlob()) {
    const blob = await get(key, { access: "private" });
    if (!blob || blob.statusCode !== 200 || !blob.stream) return null;
    return Buffer.from(await new Response(blob.stream).arrayBuffer());
  }
  try {
    return await fs.readFile(path.join(storageDir, path.basename(key)));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function deleteMedia(key: string): Promise<void> {
  if (useBlob()) {
    await del(key);
    return;
  }
  await fs.unlink(path.join(storageDir, path.basename(key))).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
}
