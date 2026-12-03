import type { Metadata } from "next";
import Image from "next/image";
import { ContactActions } from "@/components/contact-actions";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, breadcrumbSchema, JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { publicApi, PublicLocation, PublicListing } from "@/lib/public-api";
import { getLocationImage } from "@/lib/location-images";
import { getProfileImage } from "@/lib/profile-images";

type Result = { location: PublicLocation; items: PublicListing[]; pagination: { page: number; pages: number; total: number } };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await publicApi<Result>(`/locations/${encodeURIComponent(slug)}`);
  if (!data) return { title: "Location not found", robots: { index: false, follow: false } };
  const title = `Companions in ${data.location.city}, Bengaluru`;
  const description = `Browse approved companion and model profiles in ${data.location.city}, ${data.location.state}.`;
  return { title, description, alternates: { canonical: `/location/${data.location.slug}` }, openGraph: { title, description, type: "website" } };
}

export default async function LocationPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = Math.max(1, Number(query.page) || 1);
  const data = await publicApi<Result>(`/locations/${encodeURIComponent(slug)}?page=${page}&limit=24`);
  if (!data) notFound();
  const crumbs = [{ name: "Home", href: "/" }, { name: "Locations", href: "/locations" }, { name: data.location.city, href: `/location/${data.location.slug}` }];
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: `Companion directory in ${data.location.city}`, description: `Approved companion and model profiles in ${data.location.city}, ${data.location.state}.`, url: `${base}/location/${data.location.slug}`,
    about: { "@type": "Place", name: data.location.city, address: { "@type": "PostalAddress", addressLocality: data.location.city, addressRegion: data.location.state, addressCountry: data.location.country } },
    mainEntity: { "@type": "ItemList", numberOfItems: data.pagination.total, itemListElement: data.items.map((item, index) => ({ "@type": "ListItem", position: (page - 1) * 24 + index + 1, url: `${base}/profiles/${item.slug}`, name: item.displayName })) },
  };
  return <>
    <JsonLd data={structuredData} /><JsonLd data={breadcrumbSchema(crumbs)} /><SiteHeader />
    <main id="main-content" className="shell public-page directory-page">
      <Breadcrumbs items={crumbs} />
      <section className="location-hero">
        {getLocationImage(data.location.slug) && <Image className="location-hero-image" src={getLocationImage(data.location.slug)!} alt="" fill priority sizes="(max-width: 900px) 100vw, 1160px" />}
        <div className="location-hero-copy"><p className="eyebrow">Bengaluru locality</p><h1>Professionals in {data.location.city}</h1><p>Explore reviewed profiles in {data.location.city}, {data.location.state}. See listing details and approved profile photos.</p></div>
      </section>
      <p className="result-count">{data.pagination.total} approved {data.pagination.total === 1 ? "profile" : "profiles"}</p>
      {data.items.length ? <div className="grid public-grid profile-cards">{data.items.map(item => <article className="tile profile-card" key={item.slug}>
        {getProfileImage(item.slug, item.portfolioMedia) ? <Image className="profile-card-image" src={getProfileImage(item.slug, item.portfolioMedia)!} alt={`${item.displayName} portfolio`} width={800} height={600} sizes="(max-width: 650px) 100vw, (max-width: 1000px) 50vw, 33vw" unoptimized /> : <div className="profile-card-placeholder" aria-hidden="true"><span>SK</span></div>}
        <p className="eyebrow">{item.categoryId?.name || "Professional"}</p><h2>{item.displayName}</h2><p>{item.publicBio.slice(0, 180)}{item.publicBio.length > 180 ? "…" : ""}</p>
        <p className="muted">{item.age ? `${item.age} years · ` : ""}{data.location.city}, {data.location.state}</p><ContactActions phone={item.publicPhone} /><Link className="profile-link" href={`/profiles/${item.slug}`}>View profile <span aria-hidden="true">→</span></Link>
      </article>)}</div> : <p className="empty-state">There are no approved profiles in this locality yet. Browse <Link href="/locations">other Bengaluru locations</Link>.</p>}
      {data.pagination.pages > 1 && <nav className="pagination" aria-label="Profile pages">{page > 1 && <Link href={`/location/${data.location.slug}?page=${page - 1}`}>← Previous</Link>}<span>Page {page} of {data.pagination.pages}</span>{page < data.pagination.pages && <Link href={`/location/${data.location.slug}?page=${page + 1}`}>Next →</Link>}</nav>}
    </main>
    <SiteFooter />
  </>;
}
