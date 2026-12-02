const API = process.env.API_INTERNAL_URL || "http://localhost:4000";
export async function publicApi<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API}/api/public${path}`, { next: { revalidate: 180 } });
    if (!response.ok) return null;
    return await response.json() as T;
  } catch { return null; }
}
export type PublicLocation = { city: string; state: string; country: string; slug: string };
export type PublicCategory = { name: string; slug: string; description?: string };
export type PublicListing = {
  _id?: string; displayName: string; slug: string; publicBio: string; portfolioMedia?: string[];
  categoryId?: PublicCategory; locationId?: PublicLocation; publishedAt?: string;
};
