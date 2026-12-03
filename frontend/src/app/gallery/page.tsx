import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter, SiteHeader, Breadcrumbs } from "@/components/site-chrome";
import { publicApi } from "@/lib/public-api";

export const revalidate = 30;
export const metadata: Metadata = { title: "Gallery", description: "Photos curated and approved for the Saumya Kapoor directory.", alternates: { canonical: "/gallery" } };
type GalleryResult = { items: { id: string; originalName: string; createdAt: string; url: string }[]; pagination: { page: number; pages: number; total: number } };

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const params = await searchParams;
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));
  const data = await publicApi<GalleryResult>(`/gallery?page=${page}&limit=48`, 30);
  const items = data?.items || [];
  const pages = data?.pagination.pages || 1;
  return <><SiteHeader /><main id="main-content" className="shell section public-gallery-page">
    <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Gallery", href: "/gallery" }]} />
    <p className="eyebrow">Curated photos</p><h1>Gallery</h1>
    <p className="page-intro">Photos uploaded to the site gallery and approved by our review team.</p>
    {items.length ? <div className="public-gallery-grid">{items.map(item => <figure className="tile public-gallery-card" key={item.id}>
      <Image src={item.url} alt={item.originalName || "Approved gallery photo"} width={800} height={600} unoptimized />
      <figcaption>{item.originalName}</figcaption>
    </figure>)}</div> : <p className="empty-state">Approved gallery photos will appear here once added by an administrator.</p>}
    {pages > 1 && <nav className="pagination" aria-label="Gallery pages">
      {page > 1 && <Link className="btn secondary" href={`/gallery?page=${page - 1}`}>Previous</Link>}
      <span>Page {page} of {pages}</span>
      {page < pages && <Link className="btn secondary" href={`/gallery?page=${page + 1}`}>Next</Link>}
    </nav>}
  </main><SiteFooter /></>;
}
