import { Router } from "express";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import { PrivacyRequest } from "../models/PrivacyRequest";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { MediaAsset } from "../models/MediaAsset";
import { requireRole } from "../middleware/requireRole";
import { audit } from "../utils/audit";
import { deleteMedia } from "../utils/media-storage";

const router = Router();
const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const validId = (s: unknown) => typeof s === "string" && mongoose.isValidObjectId(s);

router.post("/", rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false }), async (req, res) => {
  const kind = req.body?.kind;
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const details = typeof req.body?.details === "string" ? req.body.details.trim() : "";
  const listingId = req.body?.listingId ? String(req.body.listingId) : "";
  if (!["access", "correction", "erasure"].includes(kind) || !validEmail(email) || email.length > 254 || details.length < 10 || details.length > 3000 || (listingId && !validId(listingId))) {
    return res.status(400).json({ error: "Provide a valid request type, contact email, details and optional listing reference" });
  }
  const item = await PrivacyRequest.create({ kind, contactEmail: email, details, listingId: listingId || null });
  await audit(req, res, "privacy.request_submitted", "privacy_request", String(item._id), { kind, status: item.status });
  // Do not disclose whether the supplied email or listing is associated with an account.
  res.status(201).json({ message: "Your privacy request has been received. The team will verify your authority before taking action.", reference: String(item._id) });
});

router.get("/", requireRole("admin"), async (req, res) => {
  const allowed = ["submitted", "verifying", "approved", "rejected", "completed"];
  const status = typeof req.query.status === "string" && allowed.includes(req.query.status) ? req.query.status : undefined;
  const items = await PrivacyRequest.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ items });
});

router.patch("/:id", requireRole("admin"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid privacy request ID" });
  const item = await PrivacyRequest.findById(req.params.id);
  if (!item) return res.status(404).json({ error: "Privacy request not found" });
  const status = req.body?.status;
  const identityVerified = req.body?.identityVerified === true;
  const verificationNote = typeof req.body?.verificationNote === "string" ? req.body.verificationNote.trim().slice(0, 1000) : item.verificationNote;
  const resolution = typeof req.body?.resolution === "string" ? req.body.resolution.trim().slice(0, 2000) : item.resolution;
  if (!["verifying", "approved", "rejected", "completed"].includes(status)) return res.status(400).json({ error: "Choose verifying, approved, rejected or completed. Erasure is completed through the separate verified action." });
  if (status === "completed" && (item.kind === "erasure" || !item.identityVerified || resolution.length < 10)) return res.status(409).json({ error: "Only verified access/correction requests with a recorded resolution can be completed here" });
  if (status === "approved" && (!identityVerified || verificationNote.length < 10)) return res.status(409).json({ error: "Verify the requester's authority and record the verification method before approval" });
  item.status = status;
  item.identityVerified = identityVerified;
  item.verificationNote = verificationNote;
  item.resolution = resolution;
  item.handledBy = res.locals.adminUser._id;
  await item.save();
  await audit(req, res, "privacy.request_updated", "privacy_request", String(item._id), { kind: item.kind, status, identityVerified });
  res.json({ item });
});

router.post("/:id/execute-erasure", requireRole("admin"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid privacy request ID" });
  const item = await PrivacyRequest.findById(req.params.id);
  if (!item) return res.status(404).json({ error: "Privacy request not found" });
  if (item.kind !== "erasure" || item.status !== "approved" || !item.identityVerified) return res.status(409).json({ error: "Only an approved erasure request with verified authority can be executed" });
  if (!item.listingId) return res.status(409).json({ error: "This request has no linked listing. Complete the applicable manual data review before marking it complete." });
  const listing = await ProfessionalListing.findById(item.listingId);
  if (!listing) return res.status(404).json({ error: "Linked listing not found; review related records before completion" });
  const assets = await MediaAsset.find({ $or: [{ listingId: listing._id }, { _id: { $in: listing.portfolioMedia.map((value: string) => value.match(/[a-f0-9]{24}/i)?.[0]).filter(Boolean) } }] }).select("_id storageKey").lean() as unknown as Array<{_id: mongoose.Types.ObjectId; storageKey: string}>;
  await Promise.all(assets.map(asset => deleteMedia(asset.storageKey)));
  await MediaAsset.deleteMany({ _id: { $in: assets.map(asset => asset._id) } });
  await ProfessionalListing.updateMany({}, { $pull: { portfolioMedia: { $in: assets.map(asset => `/api/media/${asset._id}`) } } });
  await PrivacyRequest.updateMany({ listingId: listing._id, _id: { $ne: item._id } }, { $set: { listingId: null, resolution: "Linked listing was erased following a verified privacy request." } });
  await listing.deleteOne();
  item.status = "completed";
  item.resolution = (typeof req.body?.resolution === "string" ? req.body.resolution.trim().slice(0, 2000) : "Verified listing and associated media erased.");
  item.completedAt = new Date();
  item.handledBy = res.locals.adminUser._id;
  await item.save();
  await audit(req, res, "privacy.erasure_executed", "listing", String(listing._id), { privacyRequestId: String(item._id), mediaAssetsDeleted: assets.length });
  res.json({ message: "Linked listing and associated media records were erased.", mediaAssetsDeleted: assets.length, item });
});

export default router;
