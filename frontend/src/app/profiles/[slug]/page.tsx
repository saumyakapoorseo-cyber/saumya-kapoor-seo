import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, breadcrumbSchema, JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { publicApi, PublicListing } from "@/lib/public-api";
import ReportForm from "./report-form";
import ReviewSection from "./review-section";
import { ContactActions } from "@/components/contact-actions";
import { getProfileImage, getProfileImages } from "@/lib/profile-images";

type Result = { listing: PublicListing };
type ReviewData = { items: { reviewerName: string; rating: number; reviewText: string; createdAt: string }[]; summary: { average: number; count: number } };
const siteBase = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
const absoluteImage = (path: string) => new URL(path, siteBase()).toString();

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await publicApi<Result>(`/profiles/${encodeURIComponent(slug)}`);
  if (!data) return { title: "Profile not found", robots: { index: false, follow: false } };
  const item = data.listing;
  const description = item.publicBio.replace(/\s+/g, " ").slice(0, 155);
  const images = getProfileImages(item.slug, item.portfolioMedia || []).slice(0, 4).map(absoluteImage);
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
  const [relatedData, reviewData] = await Promise.all([
    item.categoryId ? publicApi<{ items: PublicListing[] }>(`/categories/${encodeURIComponent(item.categoryId.slug)}?limit=6`) : Promise.resolve(null),
    publicApi<ReviewData>(`/profiles/${encodeURIComponent(slug)}/reviews`, 30),
  ]);
  const relatedProfiles = (relatedData?.items || []).filter(profile => profile.slug !== item.slug).slice(0, 4);
  const crumbs = [{ name: "Home", href: "/" }, { name: "Locations", href: "/locations" }, ...(item.locationId ? [{ name: item.locationId.city, href: `/location/${item.locationId.slug}` }] : []), { name: item.displayName, href: `/profiles/${item.slug}` }];
  const imagePaths = getProfileImages(item.slug, item.portfolioMedia || []);
  const images = imagePaths.map(absoluteImage);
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
      <ContactActions phone={item.publicPhone} />
      <section className="profile-information" aria-label={`${item.displayName} photos and profile information`}>
        <div className="profile-photo-panel">
          <p className="eyebrow">Approved portfolio</p><h2>Photos of {item.displayName}</h2>
          {imagePaths.length > 0 ? <div className="profile-gallery" aria-label={`${item.displayName} approved portfolio images`}>
            {imagePaths.map((src, index) => <Image key={`${src}-${index}`} src={src} alt={`${item.displayName} portfolio image ${index + 1}`} width={1200} height={900} sizes="(max-width: 650px) 100vw, (max-width: 1000px) 50vw, 34vw" unoptimized priority={index === 0} />)}
          </div> : <div className="profile-gallery-empty">Photos will appear here when approved.</div>}
        </div>
        <div className="profile-details-column">
          <div className="tile profile-facts">
            <p className="eyebrow">At a glance</p><h2 id="profile-information-heading">Profile information</h2>
            <dl>
            <div><dt>Name</dt><dd>{item.displayName}</dd></div>
            {item.age && <div><dt>Age</dt><dd>{item.age}</dd></div>}
            {item.gender && <div><dt>Gender</dt><dd>{item.gender}</dd></div>}
            {item.languages?.length ? <div><dt>Languages</dt><dd>{item.languages.join(", ")}</dd></div> : null}
            {item.orientation && <div><dt>Orientation</dt><dd>{item.orientation}</dd></div>}
            {item.height && <div><dt>Height</dt><dd>{item.height}</dd></div>}
            {item.ethnicity && <div><dt>Ethnicity</dt><dd>{item.ethnicity}</dd></div>}
            {item.bust && <div><dt>Bust</dt><dd>{item.bust}</dd></div>}
            {item.shaved && <div><dt>Shaved</dt><dd>{item.shaved}</dd></div>}
            {item.smokes && <div><dt>Smokes?</dt><dd>{item.smokes}</dd></div>}
            {item.hairColor && <div><dt>Hair color</dt><dd>{item.hairColor}</dd></div>}
            {item.nationality && <div><dt>Nationality</dt><dd>{item.nationality}</dd></div>}
            {item.Duration && <div><dt>Duration</dt><dd>{item.Duration}</dd></div>}
            {item.Incall && <div><dt>Incall</dt><dd>{item.Incall}</dd></div>}
            {item.Outcall && <div><dt>Outcall</dt><dd>{item.Outcall}</dd></div>}
            {item.categoryId && <div><dt>Professional category</dt><dd><Link href={`/category/${item.categoryId.slug}`}>{item.categoryId.name}</Link></dd></div>}
            {item.locationId && <><div><dt>City</dt><dd><Link href={`/location/${item.locationId.slug}`}>{item.locationId.city}</Link></dd></div><div><dt>Country</dt><dd>{item.locationId.country}</dd></div></>}
            <div><dt>Directory status</dt><dd><span className="profile-approved">Reviewed and approved</span></dd></div>
            </dl>
          </div>
          {item.categoryId && <div className="tile profile-service-card"><p className="eyebrow">Professional services</p><h2>{item.categoryId.name}</h2><p>Explore other reviewed professionals in this category.</p><Link className="profile-link" href={`/category/${item.categoryId.slug}`}>Browse category <span aria-hidden="true">→</span></Link></div>}
        </div>
      </section>
      <section className="tile profile-bio"><p className="eyebrow">About this professional</p><h2>About {item.displayName}</h2><p>{item.publicBio}</p></section>
      <ReviewSection slug={item.slug} items={reviewData?.items || []} average={reviewData?.summary.average || 0} count={reviewData?.summary.count || 0} />
      {relatedProfiles.length > 0 && <section className="profile-related-section" aria-labelledby="related-profiles-heading">
        <div className="section-head"><div><p className="eyebrow">Continue exploring</p><h2 id="related-profiles-heading">More professionals in {item.categoryId?.name}</h2></div><Link className="text-link" href={`/category/${item.categoryId?.slug}`}>View category <span aria-hidden="true">→</span></Link></div>
        <div className="grid profile-related-grid">{relatedProfiles.map(profile => <article className="tile profile-related-card" key={profile.slug}>
          {getProfileImage(profile.slug, profile.portfolioMedia) ? <Image className="profile-card-image" src={getProfileImage(profile.slug, profile.portfolioMedia)!} alt={`${profile.displayName} portfolio`} width={800} height={600} sizes="(max-width: 650px) 100vw, 25vw" unoptimized /> : <div className="profile-card-placeholder" aria-hidden="true"><span>{profile.displayName.slice(0, 1)}</span></div>}
          <h3>{profile.displayName}</h3><p className="muted">{profile.locationId ? `${profile.locationId.city}, ${profile.locationId.state}` : item.locationId?.city}</p><Link className="profile-link" href={`/profiles/${profile.slug}`}>View profile <span aria-hidden="true">→</span></Link>
        </article>)}</div>
      </section>}
      {item._id && <ReportForm listingId={item._id} />}
      <p className="muted profile-disclaimer">This profile is intended for adults. Contact details are provided for direct communication with the listed companion.</p>
    </main>
    <SiteFooter />
  </>;
}
