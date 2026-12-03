const deploymentOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "";
const API = process.env.BACKEND_INTERNAL_URL || process.env.API_INTERNAL_URL || deploymentOrigin || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:4000";
export function backendApiUrl(path: string): string {
  return new URL(path.replace(/^\/+/, ""), `${API.replace(/\/$/, "")}/`).toString();
}
export async function publicApi<T>(path: string, revalidateSeconds = 180): Promise<T | null> {
  try {
    const response = await fetch(backendApiUrl(`/api/public${path}`), { next: { revalidate: revalidateSeconds } });
    if (!response.ok) return null;
    return await response.json() as T;
  } catch { return null; }
}
export type PublicLocation = { city: string; state: string; country: string; slug: string };
export type PublicCategory = { name: string; slug: string; description?: string };
export type PublicListing = {
  _id?: string; displayName: string; slug: string; publicBio: string; portfolioMedia?: string[]; languages?: string[];
  categoryId?: PublicCategory; locationId?: PublicLocation; publishedAt?: string; age?: number; publicPhone?: string;
  orientation?: string; height?: string; ethnicity?: string; bust?: string; shaved?: string; smokes?: string; hairColor?: string; nationality?: string; gender?: string;
  Duration?: string; Incall?: string; Outcall?: string;
};
