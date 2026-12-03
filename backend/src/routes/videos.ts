import { Router } from "express";
import mongoose from "mongoose";
import { Video } from "../models/Video";
import { requireRole } from "../middleware/requireRole";
import { audit } from "../utils/audit";
import multer from "multer";
import crypto from "node:crypto";
import { deleteMedia, readMedia, storeMedia } from "../utils/media-storage";

const router = Router();
const maxVideoBytes = 100 * 1024 * 1024;
const videoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxVideoBytes, files: 1, fields: 2 } });
function youtubeId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let id = "";
    if (host === "youtu.be") id = url.pathname.slice(1);
    else if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
      id = url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] || "";
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

router.get("/", requireRole("editor"), async (_req, res) => {
  const items = await Video.find().sort({ updatedAt: -1 }).limit(100).lean();
  res.json({ items });
});

router.post("/upload", requireRole("editor"), (req, res, next) => {
  videoUpload.single("video")(req, res, error => {
    if (error) return res.status(400).json({ error: error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE" ? "Video must be 100 MB or smaller" : "Invalid video upload" });
    next();
  });
}, async (req, res) => {
  let storageKey = "";
  try {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    const file = req.file;
    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime", "video/ogg"];
    if (title.length < 3 || title.length > 140) return res.status(400).json({ error: "Video title must be 3–140 characters" });
    if (description.length > 400) return res.status(400).json({ error: "Video description must be 400 characters or fewer" });
    if (!file || !allowedTypes.includes(file.mimetype)) return res.status(415).json({ error: "Choose an MP4, WebM, MOV, or OGG video" });
    const ext = ({ "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/ogg": "ogv" } as Record<string, string>)[file.mimetype];
    storageKey = await storeMedia(`${crypto.randomUUID()}.${ext}`, file.buffer, file.mimetype);
    const item = await Video.create({ title, description, source: "upload", storageKey, mimeType: file.mimetype, size: file.size, authorId: res.locals.adminUser._id });
    await audit(req, res, "video.uploaded", "video", String(item._id), { size: file.size, mimeType: file.mimetype });
    res.status(201).json({ item });
  } catch (error) {
    if (storageKey) await deleteMedia(storageKey).catch(() => undefined);
    console.error("Video upload failed", error);
    res.status(400).json({ error: "Video could not be stored. Try an MP4 or WebM file under 100 MB." });
  }
});

router.get("/:id/file", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
  const item = await Video.findOne({ _id: req.params.id, source: "upload", status: "published" }).select("storageKey mimeType size").lean() as { storageKey: string; mimeType: string; size: number } | null;
  if (!item) return res.status(404).end();
  const bytes = await readMedia(item.storageKey);
  if (!bytes) return res.status(404).end();
  res.set({ "Content-Type": item.mimeType, "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=3600", "Content-Disposition": "inline" });
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) return res.status(416).set("Content-Range", `bytes */${bytes.length}`).end();
    const start = match[1] ? Number(match[1]) : Math.max(0, bytes.length - Number(match[2]));
    const end = match[2] && match[1] ? Math.min(Number(match[2]), bytes.length - 1) : bytes.length - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= bytes.length) return res.status(416).set("Content-Range", `bytes */${bytes.length}`).end();
    res.status(206).set({ "Content-Range": `bytes ${start}-${end}/${bytes.length}`, "Content-Length": String(end - start + 1) });
    return res.send(bytes.subarray(start, end + 1));
  }
  res.set("Content-Length", String(bytes.length));
  res.send(bytes);
});

router.post("/", requireRole("editor"), async (req, res) => {
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
  const videoId = youtubeId(req.body?.url);
  if (title.length < 3 || title.length > 140) return res.status(400).json({ error: "Video title must be 3–140 characters" });
  if (description.length > 400) return res.status(400).json({ error: "Video description must be 400 characters or fewer" });
  if (!videoId) return res.status(400).json({ error: "Enter a valid YouTube video URL" });
  const item = await Video.create({ title, description, videoId, authorId: res.locals.adminUser._id });
  await audit(req, res, "video.created", "video", String(item._id));
  res.status(201).json({ item });
});

router.patch("/:id", requireRole("editor"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid video ID" });
  const item = await Video.findById(req.params.id);
  if (!item) return res.status(404).json({ error: "Video not found" });
  const body = req.body || {};
  const contentChanged = body.title !== undefined || body.description !== undefined || body.url !== undefined;
  if (body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim().length < 3 || body.title.trim().length > 140) return res.status(400).json({ error: "Video title must be 3–140 characters" });
    item.title = body.title.trim();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.trim().length > 400) return res.status(400).json({ error: "Video description must be 400 characters or fewer" });
    item.description = body.description.trim();
  }
  if (body.url !== undefined) {
    const videoId = youtubeId(body.url);
    if (!videoId) return res.status(400).json({ error: "Enter a valid YouTube video URL" });
    item.videoId = videoId;
  }
  if (body.status !== undefined) {
    if (!["draft", "published", "archived"].includes(body.status)) return res.status(400).json({ error: "Invalid video status" });
    if (body.status === "published" && res.locals.adminUser.role === "editor") return res.status(403).json({ error: "Only admins can publish videos" });
    item.status = body.status;
    item.publishedAt = body.status === "published" ? (item.publishedAt || new Date()) : null;
  } else if (contentChanged) {
    item.status = "draft";
    item.publishedAt = null;
  }
  await item.save();
  await audit(req, res, "video.updated", "video", String(item._id), { status: item.status });
  res.json({ item });
});

export default router;
