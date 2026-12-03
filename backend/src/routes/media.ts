import { Router } from "express";
import multer from "multer";
import sharp from "sharp";
import crypto from "node:crypto";
import path from "node:path";
import mongoose from "mongoose";
import { MediaAsset } from "../models/MediaAsset";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { requireRole } from "../middleware/requireRole";
import { audit } from "../utils/audit";
import { deleteMedia, readMedia, storeMedia } from "../utils/media-storage";

const router = Router();
const maxBytes = 4 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxBytes, files: 1, fields: 3 } });
const validId = (value: unknown) => typeof value === "string" && mongoose.isValidObjectId(value);

router.post("/upload", requireRole("editor"), (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error) return res.status(400).json({ error: error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE" ? "Image must be 4 MB or smaller on Vercel" : "Invalid image upload" });
    next();
  });
}, async (req, res) => {
  let storageKey = "";
  try {
    if (!req.file?.buffer) return res.status(400).json({ error: "Choose an image to upload" });
    const listingId = req.body?.listingId;
    const galleryVisible = req.body?.gallery === "true";
    if (req.body?.gallery !== undefined && req.body.gallery !== "true" && req.body.gallery !== "false") return res.status(400).json({ error: "Invalid gallery setting" });
    if (galleryVisible && listingId) return res.status(400).json({ error: "Gallery photos cannot be linked to a profile" });
    if (listingId && !validId(listingId)) return res.status(400).json({ error: "Invalid listing ID" });
    if (listingId && !(await ProfessionalListing.exists({ _id: listingId }))) return res.status(404).json({ error: "Listing not found" });

    // Decode the image and re-encode it. This strips metadata and prevents serving the original upload.
    const image = sharp(req.file.buffer, { failOn: "error", limitInputPixels: 40_000_000 });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || !["jpeg", "png", "webp"].includes(metadata.format || "")) {
      return res.status(415).json({ error: "Only valid JPEG, PNG and WebP images are accepted" });
    }
    if (metadata.width > 8000 || metadata.height > 8000) return res.status(400).json({ error: "Image dimensions must not exceed 8000 × 8000 pixels" });
    const output = await image.rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toBuffer();
    storageKey = await storeMedia(`${crypto.randomUUID()}.webp`, output);
    const dimensions = await sharp(output).metadata();
    const asset = await MediaAsset.create({ storageKey, originalName: path.basename(req.file.originalname).slice(0, 180), mimeType: "image/webp", size: output.length, width: dimensions.width, height: dimensions.height, listingId: listingId || null, galleryVisible, uploadedBy: res.locals.adminUser._id, status: "pending_review" });
    await audit(req, res, "media.uploaded", "media", String(asset._id), { status: asset.status, size: asset.size });
    res.status(201).json({ asset: { id: String(asset._id), url: `/api/media/${asset._id}`, status: asset.status, width: asset.width, height: asset.height } });
  } catch (error) {
    if (storageKey) await deleteMedia(storageKey).catch(() => undefined);
    console.error("Media upload failed", error);
    res.status(400).json({ error: "Image could not be processed. Upload a valid JPEG, PNG or WebP image." });
  }
});

router.get("/review", requireRole("editor"), async (req, res) => {
  const status = typeof req.query.status === "string" && ["pending_review", "approved", "rejected"].includes(req.query.status) ? req.query.status : "pending_review";
  const items = await MediaAsset.find({ status }).populate("listingId", "displayName slug").sort({ createdAt: 1 }).limit(100).select("originalName size width height listingId galleryVisible status createdAt rejectionReason").lean();
  res.json({ items: items.map((item: any) => ({ ...item, url: `/api/media/${item._id}` })) });
});

router.get("/gallery", requireRole("editor"), async (req, res) => {
  const status = typeof req.query.status === "string" && ["pending_review", "approved", "rejected"].includes(req.query.status) ? req.query.status : "pending_review";
  const items = await MediaAsset.find({ galleryVisible: true, status }).sort({ createdAt: -1 }).limit(100).select("originalName size width height status createdAt rejectionReason").lean();
  res.json({ items });
});

router.get("/:id/preview", requireRole("editor"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).end();
  const asset = await MediaAsset.findById(req.params.id).select("storageKey").lean() as { storageKey: string } | null;
  if (!asset) return res.status(404).end();
  const bytes = await readMedia(asset.storageKey);
  if (!bytes) return res.status(404).end();
  res.set({ "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store", "Content-Disposition": "inline" });
  res.send(bytes);
});

router.patch("/:id/review", requireRole("admin"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid media ID" });
  const status = req.body?.status;
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ error: "Choose approved or rejected" });
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : "";
  if (status === "rejected" && !reason) return res.status(400).json({ error: "Provide a reason when rejecting an image" });
  const asset = await MediaAsset.findById(req.params.id);
  if (!asset) return res.status(404).json({ error: "Media not found" });
  asset.status = status;
  asset.reviewedBy = res.locals.adminUser._id;
  asset.reviewedAt = new Date();
  asset.rejectionReason = status === "rejected" ? reason : "";
  await asset.save();
  if (status === "approved" && asset.listingId) {
    await ProfessionalListing.updateOne({ _id: asset.listingId }, { $addToSet: { portfolioMedia: `/api/media/${asset._id}` } });
  }
  await audit(req, res, `media.${status}`, "media", String(asset._id), { reason });
  res.json({ asset: { id: String(asset._id), status: asset.status } });
});

// Public delivery is deliberately limited to approved, re-encoded WebP assets.
export const mediaDeliveryRouter = Router();
mediaDeliveryRouter.get("/:id", async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).end();
  const asset = await MediaAsset.findOne({ _id: req.params.id, status: "approved" }).select("storageKey").lean() as { storageKey: string } | null;
  if (!asset) return res.status(404).end();
  try {
    const bytes = await readMedia(asset.storageKey);
    if (!bytes) return res.status(404).end();
    res.set({ "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=3600, s-maxage=86400", "Content-Disposition": "inline" });
    res.send(bytes);
  } catch { res.status(404).end(); }
});

export default router;
