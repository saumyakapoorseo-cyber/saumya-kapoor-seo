import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { get, put } from "@vercel/blob";
import { MediaAsset } from "../models/MediaAsset";
import { ProfessionalListing } from "../models/ProfessionalListing";

type SuppliedProfile = { slug: string; displayName: string };
const apply = process.argv.includes("--apply");
const profilesPath = path.resolve(__dirname, "../data/suppliedProfiles.json");
const uploadDir = path.resolve(process.env.MEDIA_STORAGE_DIR || "./uploads");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured.");
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN is not configured locally.");

  const profiles = JSON.parse(await fs.readFile(profilesPath, "utf8")) as SuppliedProfile[];
  if (profiles.length !== 20) throw new Error("Expected exactly the 20 imported profiles.");
  await mongoose.connect(uri);
  try {
    const listings = await ProfessionalListing.find({ slug: { $in: profiles.map(profile => profile.slug) } }).select("_id displayName slug").lean();
    if (listings.length !== profiles.length) throw new Error(`Found ${listings.length} of ${profiles.length} profiles in the database.`);
    const assets = await MediaAsset.find({ listingId: { $in: listings.map(listing => listing._id) }, galleryVisible: false }).sort({ originalName: 1 });
    if (assets.length !== profiles.length || new Set(assets.map(asset => String(asset.listingId))).size !== profiles.length) {
      throw new Error(`Expected one profile image per listing; found ${assets.length}.`);
    }

    const files = await Promise.all(assets.map(async asset => {
      const filename = path.basename(asset.storageKey);
      const localPath = path.join(uploadDir, filename);
      const bytes = await fs.readFile(localPath).catch(() => null);
      if (!bytes) throw new Error(`Local image file is missing for ${asset.originalName}.`);
      return { asset, bytes };
    }));

    console.log(`${apply ? "MIGRATE" : "DRY RUN"}: ${files.length} local images are ready for the configured private Blob store.`);
    if (!apply) return;

    for (const [index, { asset, bytes }] of files.entries()) {
      await put(asset.storageKey, bytes, {
        access: "private",
        addRandomSuffix: false,
        contentType: "image/webp",
        cacheControlMaxAge: 60 * 60 * 24 * 30,
      });
      const saved = await get(asset.storageKey, { access: "private" });
      if (!saved || saved.statusCode !== 200 || !saved.stream) throw new Error(`Blob verification failed for ${asset.originalName}.`);
      console.log(`Uploaded and verified ${index + 1}/${files.length}: ${asset.originalName}`);
    }
    console.log("All profile images are in Blob with the existing database storage keys.");
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch(error => {
  console.error("Profile image migration stopped:", error instanceof Error ? error.message : "Unexpected error");
  process.exitCode = 1;
});
