import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader, Breadcrumbs } from "@/components/site-chrome";
import { publicApi } from "@/lib/public-api";

export const revalidate = 30;
export const metadata: Metadata = { title: "Videos", description: "Watch the latest videos from the Saumya Kapoor directory.", alternates: { canonical: "/videos" } };
type VideoResult = { items: { _id: string; title: string; description?: string; source: "youtube" | "upload"; videoId?: string; videoUrl?: string }[]; pagination: { page: number; pages: number } };

export default async function VideosPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const params = await searchParams;
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));
  const data = await publicApi<VideoResult>(`/videos?page=${page}&limit=24`, 30);
  const items = data?.items || [];
  const pages = data?.pagination.pages || 1;
  return <><SiteHeader /><main id="main-content" className="shell section public-videos-page">
    <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Videos", href: "/videos" }]} />
    <p className="eyebrow">Watch and learn</p><h1>Videos</h1>
    <p className="page-intro">Browse videos published by our team.</p>
    {items.length ? <div className="grid public-video-grid">{items.map(video => <article className="tile public-video-card" key={video._id}>
      <div className="video-frame">{video.source === "upload" && video.videoUrl ? <video src={video.videoUrl} title={video.title} controls preload="metadata" /> : <iframe src={`https://www.youtube-nocookie.com/embed/${video.videoId}`} title={video.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}</div>
      <h2>{video.title}</h2>{video.description && <p>{video.description}</p>}
    </article>)}</div> : <p className="empty-state">Videos will appear here when published.</p>}
    {pages > 1 && <nav className="pagination" aria-label="Video pages">
      {page > 1 && <Link className="btn secondary" href={`/videos?page=${page - 1}`}>Previous</Link>}
      <span>Page {page} of {pages}</span>
      {page < pages && <Link className="btn secondary" href={`/videos?page=${page + 1}`}>Next</Link>}
    </nav>}
  </main><SiteFooter /></>;
}
