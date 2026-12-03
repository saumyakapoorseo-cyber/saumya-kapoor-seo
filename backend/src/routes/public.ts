import { Router } from "express";
import mongoose from "mongoose";
import { Category } from "../models/Category";
import { Location } from "../models/Location";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { Article } from "../models/Article";
import { Video } from "../models/Video";
import { ProfileReview } from "../models/ProfileReview";
import { MediaAsset } from "../models/MediaAsset";
import { rateLimit } from "express-rate-limit";

const router = Router();
const reviewSubmitLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "Review limit reached. Try again later." } });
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

async function attachPortfolioMedia<T extends { _id: any; portfolioMedia?: string[] }>(listings: T[]) {
  if (!listings.length) return listings;
  const assets = await MediaAsset.find({ listingId: { $in: listings.map(item => item._id) }, status: "approved" })
    .select("_id listingId createdAt").sort({ createdAt: 1 }).lean();
  const urlsByListing = new Map<string, string[]>();
  for (const asset of assets) {
    const listingId = String(asset.listingId);
    const urls = urlsByListing.get(listingId) || [];
    urls.push(`/api/media/${asset._id}`);
    urlsByListing.set(listingId, urls);
  }
  return listings.map(item => ({
    ...item,
    // MediaAsset is the source of truth for Blob-backed profile files. Preserve
    // legacy paths only when no approved asset is associated with the listing.
    portfolioMedia: urlsByListing.get(String(item._id)) || item.portfolioMedia || [],
  }));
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

router.get("/videos", async (_req, res) => {
  const { page, limit } = pageArgs(_req);
  const filter = { status: "published", publishedAt: { $lte: new Date() } };
  const [items, total] = await Promise.all([Video.find(filter)
    .select("title description source videoId publishedAt")
    .sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Video.countDocuments(filter)]);
  res.set("Cache-Control", "public, max-age=30, s-maxage=60");
  res.json({ items: items.map((item: any) => ({ ...item, source: item.source || "youtube", videoUrl: item.source === "upload" ? `/api/videos/${item._id}/file` : undefined })), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.get("/gallery", async (req, res) => {
  const { page, limit } = pageArgs(req);
  const filter = { galleryVisible: true, status: "approved" };
  const [items, total] = await Promise.all([
    MediaAsset.find(filter).select("_id originalName createdAt").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    MediaAsset.countDocuments(filter),
  ]);
  res.set("Cache-Control", "public, max-age=30, s-maxage=60");
  res.json({ items: items.map((item: any) => ({ id: String(item._id), originalName: item.originalName, createdAt: item.createdAt, url: `/api/media/${item._id}` })), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.get("/featured", async (_req, res) => {
  const filter = await publicFilter();
  const withImages = await ProfessionalListing.find({ ...filter, portfolioMedia: { $exists: true, $ne: [] } })
    .select("displayName slug publicBio portfolioMedia categoryId locationId publishedAt age publicPhone languages")
    .populate("categoryId", "name slug")
    .populate("locationId", "city state country slug")
    .sort({ publishedAt: -1 }).limit(48).lean();
  const remaining = 48 - withImages.length;
  const withoutImages = remaining > 0
    ? await ProfessionalListing.find({ ...filter, _id: { $nin: withImages.map(item => item._id) } })
      .select("displayName slug publicBio portfolioMedia categoryId locationId publishedAt age publicPhone languages")
      .populate("categoryId", "name slug")
      .populate("locationId", "city state country slug")
      .sort({ publishedAt: -1 }).limit(remaining).lean()
    : [];
  const items = await attachPortfolioMedia([...withImages, ...withoutImages]);
  res.set("Cache-Control", "public, max-age=10, s-maxage=30");
  res.json({ items });
});

router.get("/categories/:slug", async (req, res) => {
  const category = await Category.findOne({ slug: req.params.slug, isActive: true }).select("name slug description").lean() as unknown as { _id: mongoose.Types.ObjectId; name: string; slug: string; description: string } | null;
  if (!category) return res.status(404).json({ error: "Category not found" });
  const { page, limit } = pageArgs(req);
  const filter = await publicFilter({ categoryId: category._id });
  const [items, total] = await Promise.all([
    ProfessionalListing.find(filter).select("displayName slug publicBio portfolioMedia categoryId locationId publishedAt age publicPhone languages").populate("categoryId", "name slug").populate("locationId", "city state country slug").sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ProfessionalListing.countDocuments(filter)
  ]);
  res.set("Cache-Control", "public, max-age=30, s-maxage=180");
  res.json({ category, items: await attachPortfolioMedia(items), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.get("/locations/:slug", async (req, res) => {
  const location = await Location.findOne({ slug: req.params.slug, isActive: true }).select("city state country slug").lean() as unknown as { _id: mongoose.Types.ObjectId; city: string; state: string; country: string; slug: string } | null;
  if (!location) return res.status(404).json({ error: "Location not found" });
  const { page, limit } = pageArgs(req);
  const filter = await publicFilter({ locationId: location._id });
  const [items, total] = await Promise.all([
    ProfessionalListing.find(filter).select("displayName slug publicBio portfolioMedia categoryId locationId publishedAt age publicPhone languages").populate("categoryId", "name slug").populate("locationId", "city state country slug").sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ProfessionalListing.countDocuments(filter)
  ]);
  res.set("Cache-Control", "public, max-age=30, s-maxage=180");
  res.json({ location, items: await attachPortfolioMedia(items), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.get("/profiles/search", async (req, res) => {
  const { page, limit } = pageArgs(req);
  const filter: Record<string, any> = await publicFilter();
  const categorySlug = typeof req.query.category === "string" ? req.query.category : "";
  const citySlug = typeof req.query.city === "string" ? req.query.city : "";
  const nameQuery = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
  if (nameQuery) filter.displayName = { $regex: nameQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  if (categorySlug) {
    const category = await Category.findOne({ slug: categorySlug, isActive: true }).select("_id").lean() as { _id: mongoose.Types.ObjectId } | null;
    if (!category) return res.json({ items: [], pagination: { page, limit, total: 0, pages: 0 } });
    filter.categoryId = category._id;
  }
  if (citySlug) {
    const location = await Location.findOne({ slug: citySlug, isActive: true }).select("_id").lean() as { _id: mongoose.Types.ObjectId } | null;
    if (!location) return res.json({ items: [], pagination: { page, limit, total: 0, pages: 0 } });
    filter.locationId = location._id;
  }
  const minAge = req.query.minAge === undefined ? undefined : Number(req.query.minAge);
  const maxAge = req.query.maxAge === undefined ? undefined : Number(req.query.maxAge);
  if (minAge !== undefined || maxAge !== undefined) {
    if ((minAge !== undefined && (!Number.isInteger(minAge) || minAge < 18 || minAge > 100)) || (maxAge !== undefined && (!Number.isInteger(maxAge) || maxAge < 18 || maxAge > 100)) || (minAge !== undefined && maxAge !== undefined && minAge > maxAge)) {
      return res.status(400).json({ error: "Choose a valid age range from 18 to 100" });
    }
    filter.age = { ...(minAge !== undefined ? { $gte: minAge } : {}), ...(maxAge !== undefined ? { $lte: maxAge } : {}) };
  }
  const [items, total] = await Promise.all([
    ProfessionalListing.find(filter).select("displayName slug publicBio portfolioMedia categoryId locationId publishedAt age publicPhone languages").populate("categoryId", "name slug").populate("locationId", "city state country slug").sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ProfessionalListing.countDocuments(filter),
  ]);
  res.set("Cache-Control", "public, max-age=15, s-maxage=30");
  res.json({ items: await attachPortfolioMedia(items), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.get("/profiles/:slug/reviews", async (req, res) => {
  const listing = await ProfessionalListing.findOne(await publicFilter({ slug: req.params.slug })).select("_id").lean() as { _id: mongoose.Types.ObjectId } | null;
  if (!listing) return res.status(404).json({ error: "Profile not found" });
  const [items, summary] = await Promise.all([
    ProfileReview.find({ listingId: listing._id, status: "approved" }).select("reviewerName rating reviewText createdAt").sort({ createdAt: -1 }).limit(30).lean(),
    ProfileReview.aggregate([{ $match: { listingId: listing._id, status: "approved" } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]),
  ]);
  res.set("Cache-Control", "public, max-age=15, s-maxage=30");
  res.json({ items, summary: { average: summary[0]?.average || 0, count: summary[0]?.count || 0 } });
});

router.post("/profiles/:slug/reviews", reviewSubmitLimit, async (req, res) => {
  const listing = await ProfessionalListing.findOne(await publicFilter({ slug: req.params.slug })).select("_id").lean() as { _id: mongoose.Types.ObjectId } | null;
  if (!listing) return res.status(404).json({ error: "Profile not found" });
  const reviewerName = typeof req.body?.reviewerName === "string" ? req.body.reviewerName.trim().slice(0, 60) : "";
  const reviewText = typeof req.body?.reviewText === "string" ? req.body.reviewText.trim() : "";
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "Choose a rating from 1 to 5 stars" });
  if (reviewText.length < 10 || reviewText.length > 1500) return res.status(400).json({ error: "Review must be 10–1500 characters" });
  const review = await ProfileReview.create({ listingId: listing._id, reviewerName: reviewerName || "Guest", rating, reviewText, status: "approved" });
  res.status(201).json({ review: { id: String(review._id), status: review.status }, message: "Thanks. Your review has been published." });
});

router.get("/profiles/:slug", async (req, res) => {
  const listing = await ProfessionalListing.findOne(await publicFilter({ slug: req.params.slug })).select("_id displayName slug publicBio portfolioMedia categoryId locationId publishedAt age publicPhone languages orientation height ethnicity bust shaved smokes hairColor nationality gender Duration Incall Outcall").populate("categoryId", "name slug").populate("locationId", "city state country slug").lean();
  if (!listing) return res.status(404).json({ error: "Profile not found" });
  res.set("Cache-Control", "public, max-age=30, s-maxage=180");
  res.json({ listing: (await attachPortfolioMedia([listing] as any))[0] });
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
