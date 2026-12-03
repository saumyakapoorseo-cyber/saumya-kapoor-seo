import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { AuditEvent } from "../models/AuditEvent";
import { MediaAsset } from "../models/MediaAsset";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { readMedia } from "../utils/media-storage";

type SuppliedProfile = { slug: string; displayName: string };
const publish = process.argv.includes("--publish");
const profilesPath = path.resolve(__dirname, "../data/suppliedProfiles.json");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured.");
  await mongoose.connect(uri);
  try {
    const profiles = JSON.parse(await fs.readFile(profilesPath, "utf8")) as SuppliedProfile[];
    if (profiles.length !== 20) throw new Error("Expected exactly the 20 imported profile records.");
    const listings = await ProfessionalListing.find({ slug: { $in: profiles.map(profile => profile.slug) } });
    if (listings.length !== profiles.length) throw new Error(`Found ${listings.length} of ${profiles.length} imported listings; nothing was published.`);
    if (listings.some(item => item.age === null || item.age < 18 || !item.adultEligibilityChecked || !item.consentConfirmed)) {
      throw new Error("At least one imported listing is missing adult eligibility or consent confirmation.");
    }

    const listingIds = listings.map(item => item._id);
    const assets = await MediaAsset.find({ listingId: { $in: listingIds }, galleryVisible: false });
    if (assets.length !== profiles.length || new Set(assets.map(item => String(item.listingId))).size !== profiles.length) {
      throw new Error(`Expected one profile image for each listing; found ${assets.length}. Nothing was published.`);
    }
    for (const asset of assets) {
      const bytes = await readMedia(asset.storageKey);
      if (!bytes) throw new Error(`Image for listing ${asset.listingId} is not readable from the configured media storage. Nothing was published.`);
    }

    const assetByListingId = new Map(assets.map(asset => [String(asset.listingId), asset]));
    console.log(`${publish ? "PUBLISH" : "DRY RUN"}: ${listings.length} listings and ${assets.length} readable images.`);
    for (const listing of listings) console.log(`${listing.displayName}: ${assetByListingId.get(String(listing._id))?.status || "missing image"}`);
    if (!publish) return;

    const now = new Date();
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const asset of assets) {
          asset.status = "approved";
          asset.reviewedAt = now;
          asset.rejectionReason = "";
          await asset.save({ session });
        }
        for (const listing of listings) {
          const asset = assetByListingId.get(String(listing._id));
          if (!asset) throw new Error(`No image found for ${listing.displayName}.`);
          listing.portfolioMedia = [`/api/media/${asset._id}`];
          listing.moderationStatus = "approved";
          listing.publishedAt = now;
          await listing.save({ session });
        }
        await AuditEvent.insertMany(listings.map(listing => ({
          actorEmail: "system",
          action: "listing.moderated",
          entityType: "listing",
          entityId: String(listing._id),
          details: { status: "approved", importedBatch: "supplied-profiles" },
        })), { session });
      });
    } finally {
      await session.endSession();
    }
    console.log(`Published ${listings.length} profiles with their approved photos.`);
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch(error => {
  console.error("Profile publication stopped:", error instanceof Error ? error.message : "Unexpected error");
  process.exitCode = 1;
});
