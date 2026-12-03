import { Router } from "express";
import mongoose from "mongoose";
import { Video } from "../models/Video";
import { readMedia } from "../utils/media-storage";

export const videoDeliveryRouter = Router();

videoDeliveryRouter.get("/:id/file", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
  const item = await Video.findOne({ _id: req.params.id, source: "upload", status: "published" })
    .select("storageKey mimeType size").lean() as { storageKey: string; mimeType: string; size: number } | null;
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
