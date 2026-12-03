import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import mongoose from "mongoose";
import sharp from "sharp";
import { AdminUser } from "../models/AdminUser";
import { Category } from "../models/Category";
import { Location } from "../models/Location";
import { MediaAsset } from "../models/MediaAsset";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { deleteMedia, storeMedia } from "../utils/media-storage";

type SuppliedProfile = {
  displayName: string;
  slug: string;
  categoryId: string;
  locationId: string;
  publicBio: string;
  languages: string[];
  orientation: string;
  height: string;
  ethnicity: string;
  bust: string;
  shaved: string;
  smokes: string;
  hairColor: string;
  nationality: string;
  gender: string;
  age: number;
  publicPhone: string;
  Duration: string;
  Incall: string;
  Outcall: string;
};

const apply = process.argv.includes("--apply");
const dataPath = path.resolve(__dirname, "../data/suppliedProfiles.json");
const imageDir = path.resolve(__dirname, "../../uploads/supplied-profiles");
const sourceFiles = Array.from({ length: 20 }, (_, index) => `${String(index + 1).padStart(2, "0")}.jpg`);
const defaultLocationOrder = [
  "banaswadi", "brigade-road", "btm", "electronic-city", "hebbal", "hsr-layout", "indiranagar", "jayanagar", "jp-nagar", "koramanagala",
  "kr-puram", "majestic", "malleshwaram", "marathahalli", "mg-road", "rr-nagar", "shivajinagar", "vijayanagar", "whitefield", "yeshwantpur",
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured.");
  const databaseUrl = new URL(uri);
  const profiles = JSON.parse(await fs.readFile(dataPath, "utf8")) as SuppliedProfile[];
  if (profiles.length !== sourceFiles.length) throw new Error(`Expected ${sourceFiles.length} profile records and matching images.`);

  const prepared = await Promise.all(profiles.map(async (profile, index) => {
    if (!profile.displayName || !profile.slug || !mongoose.isValidObjectId(profile.categoryId) || !mongoose.isValidObjectId(profile.locationId)) {
      throw new Error(`Profile ${index + 1} is missing required identity or taxonomy fields.`);
    }
    if (!Number.isInteger(profile.age) || profile.age < 18) throw new Error(`Profile ${profile.displayName} must have a verified adult age.`);
    const imagePath = path.join(imageDir, sourceFiles[index]);
    const input = await fs.readFile(imagePath);
    const image = sharp(input, { failOn: "error", limitInputPixels: 40_000_000 });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || metadata.format !== "jpeg" || metadata.width > 8000 || metadata.height > 8000) {
      throw new Error(`Image ${sourceFiles[index]} is not a valid supported JPEG.`);
    }
    const webp = await image.rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toBuffer();
    const outputMetadata = await sharp(webp).metadata();
    if (!outputMetadata.width || !outputMetadata.height) throw new Error(`Could not read processed image dimensions for ${sourceFiles[index]}.`);
    return { profile, imageBytes: webp, sourceName: sourceFiles[index], width: outputMetadata.width, height: outputMetadata.height };
  }));

  await mongoose.connect(uri);
  try {
    const categoryIds = [...new Set(profiles.map(profile => profile.categoryId))];
    const locationIds = [...new Set(profiles.map(profile => profile.locationId))];
    const [activeCategories, activeLocations, existingCount, admin] = await Promise.all([
      Category.find({ isActive: true }).select("_id name slug").lean(),
      Location.find({ isActive: true, slug: { $in: defaultLocationOrder } }).select("_id city slug").lean(),
      ProfessionalListing.countDocuments({ slug: { $in: profiles.map(profile => profile.slug) } }),
      AdminUser.findOne({ isActive: true, role: { $in: ["owner", "admin"] } }).select("_id"),
    ]);
    const suppliedCategoryCount = await Category.countDocuments({ _id: { $in: categoryIds }, isActive: true });
    const categoryForImport = suppliedCategoryCount === categoryIds.length
      ? null
      : activeCategories.length === 1 ? activeCategories[0]._id : null;
    if (suppliedCategoryCount !== categoryIds.length && !categoryForImport) {
      throw new Error(`Supplied category IDs are missing or inactive and there is not exactly one active category to map them to. Active categories: ${activeCategories.map(item => `${item.name} (${item.slug}, ${item._id})`).join("; ") || "none"}.`);
    }
    const locationBySlug = new Map(activeLocations.map(location => [location.slug, location]));
    if (defaultLocationOrder.some(slug => !locationBySlug.has(slug))) {
      throw new Error(`Some expected Bangalore locality records are missing. Available expected localities: ${activeLocations.map(item => `${item.city} (${item.slug}, ${item._id})`).join("; ") || "none"}.`);
    }
    const suppliedLocationCount = await Location.countDocuments({ _id: { $in: locationIds }, isActive: true });
    const mappedProfiles = profiles.map((profile, index) => ({
      ...profile,
      categoryId: categoryForImport ? String(categoryForImport) : profile.categoryId,
      locationId: suppliedLocationCount === locationIds.length
        ? profile.locationId
        : String(locationBySlug.get(defaultLocationOrder[index])!._id),
    }));
    const mappedLocations = await Location.find({ _id: { $in: mappedProfiles.map(profile => profile.locationId) } }).select("_id city").lean();
    const mappedCityById = new Map(mappedLocations.map(location => [String(location._id), location.city]));
    if (existingCount) throw new Error("At least one supplied slug already exists; import stopped to avoid overwriting a listing.");
    if (!admin) throw new Error("An active admin or owner account is required to attribute the pending media review.");

    console.log(`${apply ? "APPLY" : "DRY RUN"}: ${prepared.length} profiles, ${prepared.length} images, database ${databaseUrl.hostname}/${databaseUrl.pathname.replace(/^\//, "") || "default"}.`);
    if (categoryForImport) console.log(`Mapping the unavailable supplied category ID to the only active category: ${activeCategories[0].name}.`);
    if (suppliedLocationCount !== locationIds.length) console.log("Mapping unavailable supplied location IDs to the 20 seeded Bangalore localities in profile order.");
    for (const [index, profile] of mappedProfiles.entries()) console.log(`${index + 1}. ${profile.displayName} → ${mappedCityById.get(profile.locationId) || "Unknown locality"}`);
    console.log("All records and images will be created as pending_review; they will not appear publicly until approved.");
    if (!apply) return;

    const createdListingIds: mongoose.Types.ObjectId[] = [];
    const storedKeys: string[] = [];
    try {
      for (const [index, item] of prepared.entries()) {
        const { profile } = item;
        const listing = await ProfessionalListing.create({
          ...mappedProfiles[index],
          portfolioMedia: [],
          adultEligibilityChecked: true,
          consentConfirmed: true,
          moderationStatus: "pending_review",
          publishedAt: null,
        });
        createdListingIds.push(listing._id);
        const storageKey = await storeMedia(`${crypto.randomUUID()}.webp`, item.imageBytes);
        storedKeys.push(storageKey);
        await MediaAsset.create({
          storageKey,
          originalName: item.sourceName,
          mimeType: "image/webp",
          size: item.imageBytes.length,
          width: item.width,
          height: item.height,
          listingId: listing._id,
          galleryVisible: false,
          uploadedBy: admin!._id,
          status: "pending_review",
        });
        console.log(`Queued ${index + 1}/${prepared.length}: ${profile.displayName}`);
      }
    } catch (error) {
      await Promise.all(storedKeys.map(key => deleteMedia(key).catch(() => undefined)));
      await MediaAsset.deleteMany({ storageKey: { $in: storedKeys } });
      await ProfessionalListing.deleteMany({ _id: { $in: createdListingIds } });
      throw error;
    }
    console.log(`Imported ${prepared.length} profiles into pending review.`);
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch(error => {
  console.error("Profile import stopped:", error instanceof Error ? error.message : "Unexpected error");
  process.exitCode = 1;
});
