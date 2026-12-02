import { Category } from "../models/Category";
import { Location } from "../models/Location";
import { ProfessionalListing } from "../models/ProfessionalListing";

function assertLocalDemoDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Demo mode requires MONGODB_URI to point to a local demo database.");
  const target = new URL(uri);
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(target.hostname);
  const demoDatabase = target.pathname.toLowerCase().includes("demo");
  if (!localHost || !demoDatabase) {
    throw new Error("Demo data writes are allowed only to a local MongoDB database with 'demo' in its name.");
  }
}

/** Seed clearly fictional public profiles for a local frontend preview only. */
export async function seedDemoListings() {
  assertLocalDemoDatabase();
  await Category.updateOne(
    { slug: "demo-professionals" },
    { $setOnInsert: { name: "Demo Professionals", slug: "demo-professionals", description: "Fictional sample listings for local preview only.", isActive: true, sortOrder: 0 } },
    { upsert: true },
  );
  const category = await Category.findOne({ slug: "demo-professionals", isActive: true });
  if (!category) throw new Error("The local demo category is inactive.");

  const locations = await Location.find({ isActive: true }).sort({ city: 1 }).limit(20).select("_id city").lean();
  if (locations.length < 20) throw new Error("Expected 20 active local locations before seeding demo listings.");

  await Promise.all(locations.map(async (location, index) => {
    const number = String(index + 1).padStart(2, "0");
    const displayName = `Demo Professional ${number}`;
    const slug = `demo-professional-${number}`;
    const publicBio = `Fictional demonstration profile ${number}, shown only to help preview the local directory layout. This is not a real person or a real service listing.`;
    await ProfessionalListing.updateOne(
      { slug },
      {
        $set: { portfolioMedia: ["/demo-profile.svg"] },
        $setOnInsert: {
          displayName,
          slug,
          categoryId: category._id,
          locationId: location._id,
          publicBio,
          adultEligibilityChecked: true,
          consentConfirmed: true,
          moderationStatus: "approved",
          publishedAt: new Date(),
        },
      },
      { upsert: true },
    );
  }));
}
