import "dotenv/config";
import mongoose from "mongoose";
import { Category } from "../models/Category";

const requestedCategories = [
  { name: "Dating Girls", slug: "dating-girls" },
  { name: "Cheap Escorts", slug: "cheap-escorts" },
  { name: "College Girls", slug: "college-girls" },
  { name: "Anal Escorts", slug: "anal-escorts" },
  { name: "VIP Models", slug: "vip-models" },
  { name: "Aunty Escorts", slug: "aunty-escorts" },
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured.");
  await mongoose.connect(uri);
  try {
    for (const [index, category] of requestedCategories.entries()) {
      await Category.updateOne(
        { slug: category.slug },
        { $set: { ...category, description: "", isActive: true, sortOrder: 10 + index } },
        { upsert: true },
      );
      console.log(`Available: ${category.name}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch(error => {
  console.error("Could not add categories:", error instanceof Error ? error.message : "Unexpected error");
  process.exitCode = 1;
});
