import type { MetadataRoute } from "next";
import { publicApi, PublicCategory, PublicLocation, PublicListing } from "@/lib/public-api";

export const dynamic = "force-dynamic";

type SitemapData = {
  categories: (Pick<PublicCategory, "slug"> & { updatedAt?: string })[];
  locations: (Pick<PublicLocation, "slug"> & { updatedAt?: string })[];
  profiles: (Pick<PublicListing, "slug"> & { updatedAt?: string })[];
  articles: { slug: string; updatedAt?: string }[];
};

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
const lastModified = (value?: string) => value ? new Date(value) : new Date();

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const data = await publicApi<SitemapData>("/sitemap-data");

  // Keep core public pages discoverable even while the API is temporarily unavailable.
  const fixed: MetadataRoute.Sitemap = [
    { url: base, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${base}/categories`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/locations`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/articles`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/gallery`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/videos`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
  ];

  if (!data) return fixed;

  return [
    ...fixed,
    ...data.categories.map(item => ({ url: `${base}/category/${item.slug}`, lastModified: lastModified(item.updatedAt), changeFrequency: "weekly" as const, priority: 0.6 })),
    ...data.locations.map(item => ({ url: `${base}/location/${item.slug}`, lastModified: lastModified(item.updatedAt), changeFrequency: "weekly" as const, priority: 0.6 })),
    ...data.profiles.map(item => ({ url: `${base}/profiles/${item.slug}`, lastModified: lastModified(item.updatedAt), changeFrequency: "monthly" as const, priority: 0.5 })),
    ...data.articles.map(item => ({ url: `${base}/articles/${item.slug}`, lastModified: lastModified(item.updatedAt), changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
