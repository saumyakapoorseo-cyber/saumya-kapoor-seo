import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs, breadcrumbSchema, JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { publicApi, PublicLocation } from "@/lib/public-api";
import { getLocationImage } from "@/lib/location-images";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bengaluru Locations",
  description: "Browse the active Bengaluru localities in the Saumya Kapoor professional directory and open profiles by area.",
  alternates: { canonical: "/locations" },
};

export default async function LocationsPage() {
  const data = await publicApi<{ items: PublicLocation[] }>("/locations");
  const locations = data?.items || [];
  const crumbs = [{ name: "Home", href: "/" }, { name: "Locations", href: "/locations" }];
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Bengaluru professional directory locations",
    description: "Active localities available in the Bengaluru directory.",
    url: `${base}/locations`,
    mainEntity: { "@type": "ItemList", itemListElement: locations.map((location, index) => ({ "@type": "ListItem", position: index + 1, name: location.city, url: `${base}/location/${location.slug}` })) },
  };

  return <>
    <JsonLd data={structuredData} /><JsonLd data={breadcrumbSchema(crumbs)} />
    <SiteHeader />
    <main id="main-content" className="shell public-page directory-page">
      <Breadcrumbs items={crumbs} />
      <p className="eyebrow">Bengaluru directory</p><h1>Browse by locality</h1>
      <p className="page-intro">Choose an area to explore reviewed professional and event profiles. Each locality page shows active approved listings for that area.</p>
      {locations.length ? <div className="location-grid location-page-grid">{locations.map(location => <Link className="location-card" key={location.slug} href={`/location/${location.slug}`}>
        {getLocationImage(location.slug) && <Image className="location-card-image" src={getLocationImage(location.slug)!} alt="" width={900} height={600} sizes="(max-width: 650px) 50vw, (max-width: 1000px) 33vw, 25vw" />}
        <span className="location-card-content"><span className="location-pin" aria-hidden="true">⌖</span><span><strong>{location.city}</strong><small>{location.state}, {location.country}</small></span><span className="location-arrow" aria-hidden="true">↗</span></span>
      </Link>)}</div> : <p className="empty-state">No locations are currently available.</p>}
      <p className="directory-note">Profiles are informational listings for lawful, non-sexual professional and event services. Listing details are reviewed before publication.</p>
    </main>
    <SiteFooter />
  </>;
}
