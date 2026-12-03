import { Router } from "express";
import mongoose from "mongoose";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { requireRole } from "../middleware/requireRole";
import { audit } from "../utils/audit";

const router = Router();
const statuses = ["draft", "pending_review", "approved", "rejected", "suspended"] as const;
const slugify = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
const validId = (value: unknown) => typeof value === "string" && mongoose.isValidObjectId(value);
const parseAge = (value: unknown): number | null | undefined => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const age = Number(value);
  return Number.isInteger(age) && age >= 18 && age <= 100 ? age : undefined;
};
const parsePublicPhone = (value: unknown): string | null => {
  if (value === undefined || value === null || value === "") return "";
  const phone = String(value).trim().replace(/[\s().-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
};
const parseLanguages = (value: unknown): string[] | null => {
  if (value === undefined || value === null || value === "") return [];
  if (typeof value !== "string") return null;
  const languages = [...new Set(value.split(",").map(language => language.trim()).filter(Boolean))];
  return languages.length <= 10 && languages.every(language => language.length <= 40) ? languages : null;
};
const profileDetailFields = ["orientation", "height", "ethnicity", "bust", "shaved", "smokes", "hairColor", "nationality", "gender", "Duration", "Incall", "Outcall"] as const;
function parseProfileDetails(body: Record<string, unknown>) {
  const details: Record<string, string> = {};
  for (const field of profileDetailFields) {
    const value = body[field];
    if (value === undefined) continue;
    if (typeof value !== "string" || value.trim().length > 80) return null;
    details[field] = value.trim();
  }
  return details;
}

// Any authenticated staff member may view the directory records in the admin area.
router.get("/", requireRole("editor"), async (req, res) => {
  const page = Math.max(1, Math.min(1000, Number(req.query.page) || 1));
  const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 20));
  const status = typeof req.query.status === "string" && statuses.includes(req.query.status as any) ? req.query.status : undefined;
  const filter = status ? { moderationStatus: status } : {};
  const [items, total] = await Promise.all([
    ProfessionalListing.find(filter).select("displayName slug categoryId locationId moderationStatus createdAt updatedAt publishedAt").sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ProfessionalListing.countDocuments(filter)
  ]);
  res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.get("/:id", requireRole("editor"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid listing ID" });
  const listing = await ProfessionalListing.findById(req.params.id).lean();
  if (!listing) return res.status(404).json({ error: "Listing not found" });
  res.json({ listing });
});

router.post("/", requireRole("editor"), async (req, res) => {
  const body = req.body || {};
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const publicBio = typeof body.publicBio === "string" ? body.publicBio.trim() : "";
  const categoryId = body.categoryId;
  const locationId = body.locationId;
  const age = parseAge(body.age);
  const publicPhone = parsePublicPhone(body.publicPhone);
  const languages = parseLanguages(body.languages);
  const profileDetails = parseProfileDetails(body);
  if (displayName.length < 2 || displayName.length > 100) return res.status(400).json({ error: "Display name must be 2–100 characters" });
  if (publicBio.length < 20 || publicBio.length > 3000) return res.status(400).json({ error: "Public bio must be 20–3000 characters" });
  if (!validId(categoryId) || !validId(locationId)) return res.status(400).json({ error: "Select a valid category and location" });
  if (body.age !== undefined && age === undefined) return res.status(400).json({ error: "Age must be between 18 and 100" });
  if (publicPhone === null) return res.status(400).json({ error: "Enter a valid public phone number with country code" });
  if (languages === null) return res.status(400).json({ error: "Enter up to 10 languages, each 40 characters or fewer" });
  if (profileDetails === null) return res.status(400).json({ error: "Profile details must be text with at most 80 characters each" });
  if (body.adultEligibilityChecked !== true || body.consentConfirmed !== true) return res.status(400).json({ error: "Adult eligibility and explicit consent must be confirmed before submitting a listing" });
  const slug = slugify(displayName);
  if (!slug) return res.status(400).json({ error: "A valid URL slug could not be generated" });
  const uniqueSlug = `${slug}-${new mongoose.Types.ObjectId().toString().slice(-6)}`;
  const portfolioMedia = Array.isArray(body.portfolioMedia) ? body.portfolioMedia.filter((x: unknown) => typeof x === "string" && x.length <= 500).slice(0, 12) : [];
  const listing = await ProfessionalListing.create({ displayName, slug: uniqueSlug, categoryId, locationId, publicBio, portfolioMedia, age: age ?? null, publicPhone, languages, ...profileDetails, adultEligibilityChecked: true, consentConfirmed: true, moderationStatus: "pending_review" });
  await audit(req,res,"listing.created","listing",String(listing._id),{status:listing.moderationStatus});
  res.status(201).json({ listing });
});

router.patch("/:id", requireRole("editor"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid listing ID" });
  const listing = await ProfessionalListing.findById(req.params.id);
  if (!listing) return res.status(404).json({ error: "Listing not found" });
  if (listing.moderationStatus === "approved" && (res.locals.adminUser?.role as string) === "editor") return res.status(403).json({ error: "Editors cannot edit approved listings" });
  const body = req.body || {};
  const profileDetails = parseProfileDetails(body);
  if (profileDetails === null) return res.status(400).json({ error: "Profile details must be text with at most 80 characters each" });
  Object.assign(listing, profileDetails);
  if (body.displayName !== undefined) {
    if (typeof body.displayName !== "string" || body.displayName.trim().length < 2 || body.displayName.trim().length > 100) return res.status(400).json({ error: "Display name must be 2–100 characters" });
    listing.displayName = body.displayName.trim();
  }
  if (body.publicBio !== undefined) {
    if (typeof body.publicBio !== "string" || body.publicBio.trim().length < 20 || body.publicBio.trim().length > 3000) return res.status(400).json({ error: "Public bio must be 20–3000 characters" });
    listing.publicBio = body.publicBio.trim();
  }
  if (body.categoryId !== undefined) {
    if (!validId(body.categoryId)) return res.status(400).json({ error: "Invalid category ID" });
    listing.categoryId = body.categoryId;
  }
  if (body.locationId !== undefined) {
    if (!validId(body.locationId)) return res.status(400).json({ error: "Invalid location ID" });
    listing.locationId = body.locationId;
  }
  if (body.age !== undefined) {
    const age = parseAge(body.age);
    if (age === undefined) return res.status(400).json({ error: "Age must be between 18 and 100" });
    listing.age = age;
  }
  if (body.publicPhone !== undefined) {
    const phone = parsePublicPhone(body.publicPhone);
    if (phone === null) return res.status(400).json({ error: "Enter a valid public phone number with country code" });
    listing.publicPhone = phone;
  }
  if (body.languages !== undefined) {
    const languages = parseLanguages(body.languages);
    if (languages === null) return res.status(400).json({ error: "Enter up to 10 languages, each 40 characters or fewer" });
    listing.languages = languages;
  }
  if (body.portfolioMedia !== undefined) {
    if (!Array.isArray(body.portfolioMedia) || body.portfolioMedia.length > 12 || body.portfolioMedia.some((x: unknown) => typeof x !== "string" || x.length > 500)) return res.status(400).json({ error: "Portfolio media must contain up to 12 valid media references" });
    listing.portfolioMedia = body.portfolioMedia;
  }
  // Content edits always return the record to moderation; clients cannot set status or publish dates.
  listing.moderationStatus = "pending_review";
  listing.publishedAt = null;
  await listing.save();
  await audit(req,res,"listing.updated","listing",String(listing._id),{status:listing.moderationStatus});
  res.json({ listing });
});

router.patch("/:id/moderation", requireRole("admin"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid listing ID" });
  const status = req.body?.status;
  if (!["approved", "rejected", "suspended", "pending_review"].includes(status)) return res.status(400).json({ error: "Invalid moderation status" });
  const listing = await ProfessionalListing.findById(req.params.id);
  if (!listing) return res.status(404).json({ error: "Listing not found" });
  if (!listing.adultEligibilityChecked || !listing.consentConfirmed) return res.status(409).json({ error: "Eligibility and consent checks are required before moderation" });
  listing.moderationStatus = status;
  listing.publishedAt = status === "approved" ? new Date() : null;
  await listing.save();
  await audit(req,res,"listing.moderated","listing",String(listing._id),{status});
  res.json({ listing });
});

export default router;
