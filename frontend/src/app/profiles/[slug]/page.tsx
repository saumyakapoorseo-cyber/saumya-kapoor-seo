import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, breadcrumbSchema, JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { publicApi, PublicListing } from "@/lib/public-api";
import ReportForm from "./report-form";

type Result = { listing: PublicListing };
const siteBase = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
const absoluteImage = (path: string) => new URL(path, siteBase()).toString();

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await publicApi<Result>(`/profiles/${encodeURIComponent(slug)}`);
  if (!data) return { title: "Profile not found", robots: { index: false, follow: false } };
  const item = data.listing;
  const description = item.publicBio.replace(/\s+/g, " ").slice(0, 155);
  const images = (item.portfolioMedia || []).slice(0, 4).map(absoluteImage);
  return {
    title: `${item.displayName}${item.locationId ? ` in ${item.locationId.city}` : ""}`,
    description,
    alternates: { canonical: `/profiles/${item.slug}` },
    openGraph: { type: "profile", title: item.displayName, description, url: `/profiles/${item.slug}`, images },
    twitter: images.length ? { card: "summary_large_image", images } : { card: "summary" },
  };
}

export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await publicApi<Result>(`/profiles/${encodeURIComponent(slug)}`);
  if (!data) notFound();
  const item = data.listing;
  const crumbs = [{ name: "Home", href: "/" }, { name: "Locations", href: "/locations" }, ...(item.locationId ? [{ name: item.locationId.city, href: `/location/${item.locationId.slug}` }] : []), { name: item.displayName, href: `/profiles/${item.slug}` }];
  const images = (item.portfolioMedia || []).map(absoluteImage);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: item.displayName,
      description: item.publicBio,
      url: absoluteImage(`/profiles/${item.slug}`),
      image: images.length ? images : undefined,
      jobTitle: item.categoryId?.name,
      address: item.locationId ? { "@type": "PostalAddress", addressLocality: item.locationId.city, addressRegion: item.locationId.state, addressCountry: item.locationId.country } : undefined,
    },
  };

  return <>
    <JsonLd data={structuredData} /><JsonLd data={breadcrumbSchema(crumbs)} /><SiteHeader />
    <main id="main-content" className="shell public-page profile-page">
      <Breadcrumbs items={crumbs} />
      <p className="eyebrow">Reviewed professional profile</p>
      <h1>{item.displayName}</h1>
      <p className="profile-meta">{item.categoryId?.name || "Professional"}{item.locationId ? <> <span aria-hidden="true">·</span> <Link href={`/location/${item.locationId.slug}`}>{item.locationId.city}, {item.locationId.state}</Link></> : null}</p>
      {images.length > 0 && <section className="profile-gallery" aria-label={`${item.displayName} approved portfolio images`}>
        {images.map((src, index) => <Image key={`${src}-${index}`} src={src} alt={`${item.displayName} portfolio image ${index + 1}`} width={1200} height={900} sizes="(max-width: 650px) 50vw, 33vw" unoptimized priority={index === 0} />)}
      </section>}
      <section className="tile profile-bio"><p className="eyebrow">About</p><h2>{item.displayName}</h2><p>{item.publicBio}</p></section>
      {item.categoryId && <p className="profile-related">Category: <Link href={`/category/${item.categoryId.slug}`}>{item.categoryId.name}</Link></p>}
      {item._id && <ReportForm listingId={item._id} />}
      <p className="muted profile-disclaimer">This directory provides information about lawful, non-sexual professional and event services. It does not arrange paid sexual services or bookings.</p>
    </main>
    <SiteFooter />
  </>;
}
