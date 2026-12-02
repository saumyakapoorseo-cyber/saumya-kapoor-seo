import { Router } from "express";
import mongoose from "mongoose";
import { Category } from "../models/Category";
import { Location } from "../models/Location";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { Article } from "../models/Article";

const router = Router();
const pageArgs = (req: any) => ({
  page: Math.max(1, Math.min(1000, Number(req.query.page) || 1)),
  limit: Math.max(1, Math.min(48, Number(req.query.limit) || 24))
});
const basePublicFilter = { moderationStatus: "approved", adultEligibilityChecked: true, consentConfirmed: true };
async function publicFilter(extra: Record<string, unknown> = {}) {
  const [categoryIds, locationIds] = await Promise.all([
    Category.find({ isActive: true }).distinct("_id"),
    Location.find({ isActive: true }).distinct("_id"),
  ]);
  return { ...basePublicFilter, categoryId: { $in: categoryIds }, locationId: { $in: locationIds }, ...extra };
}

router.get("/categories", async (_req, res) => {
  const categories = await Category.find({ isActive: true }).select("name slug description sortOrder").sort({ sortOrder: 1, name: 1 }).lean();
  res.set("Cache-Control", "public, max-age=60, s-maxage=300");
  res.json({ items: categories });
});

router.get("/locations", async (_req, res) => {
  const locations = await Location.find({ isActive: true }).select("city state country slug").sort({ country: 1, state: 1, city: 1 }).lean();
  res.set("Cache-Control", "public, max-age=60, s-maxage=300");
  res.json({ items: locations });
});

router.get("/featured", async (_req, res) => {
  const items = await ProfessionalListing.find(await publicFilter())
    .select("displayName slug publicBio portfolioMedia categoryId locationId publishedAt")
    .populate("categoryId", "name slug")
    .populate("locationId", "city state country slug")
    .sort({ publishedAt: -1 }).limit(6).lean();
  res.set("Cache-Control", "public, max-age=30, s-maxage=180");
  res.json({ items });
});

router.get("/categories/:slug", async (req, res) => {
  const category = await Category.findOne({ slug: req.params.slug, isActive: true }).select("name slug description").lean() as unknown as { _id: mongoose.Types.ObjectId; name: string; slug: string; description: string } | null;
  if (!category) return res.status(404).json({ error: "Category not found" });
  const { page, limit } = pageArgs(req);
  const filter = await publicFilter({ categoryId: category._id });
  const [items, total] = await Promise.all([
    ProfessionalListing.find(filter).select("displayName slug publicBio portfolioMedia categoryId locationId publishedAt").populate("categoryId", "name slug").populate("locationId", "city state country slug").sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ProfessionalListing.countDocuments(filter)
  ]);
  res.set("Cache-Control", "public, max-age=30, s-maxage=180");
  res.json({ category, items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.get("/locations/:slug", async (req, res) => {
  const location = await Location.findOne({ slug: req.params.slug, isActive: true }).select("city state country slug").lean() as unknown as { _id: mongoose.Types.ObjectId; city: string; state: string; country: string; slug: string } | null;
  if (!location) return res.status(404).json({ error: "Location not found" });
  const { page, limit } = pageArgs(req);
  const filter = await publicFilter({ locationId: location._id });
  const [items, total] = await Promise.all([
    ProfessionalListing.find(filter).select("displayName slug publicBio portfolioMedia categoryId locationId publishedAt").populate("categoryId", "name slug").populate("locationId", "city state country slug").sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ProfessionalListing.countDocuments(filter)
  ]);
  res.set("Cache-Control", "public, max-age=30, s-maxage=180");
  res.json({ location, items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.get("/profiles/:slug", async (req, res) => {
  const listing = await ProfessionalListing.findOne(await publicFilter({ slug: req.params.slug })).select("_id displayName slug publicBio portfolioMedia categoryId locationId publishedAt").populate("categoryId", "name slug").populate("locationId", "city state country slug").lean();
  if (!listing) return res.status(404).json({ error: "Profile not found" });
  res.set("Cache-Control", "public, max-age=30, s-maxage=180");
  res.json({ listing });
});

router.get("/sitemap-data", async (_req, res) => {
  const [categories, locations, profiles, articles] = await Promise.all([
    Category.find({ isActive: true }).select("slug updatedAt").lean(),
    Location.find({ isActive: true }).select("slug updatedAt").lean(),
    ProfessionalListing.find(await publicFilter()).select("slug updatedAt publishedAt").lean(),
    Article.find({ status: "published", publishedAt: { $lte: new Date() } }).select("slug updatedAt").lean()
  ]);
  res.set("Cache-Control", "public, max-age=60, s-maxage=300");
  res.json({ categories, locations, profiles, articles });
});

export default router;
