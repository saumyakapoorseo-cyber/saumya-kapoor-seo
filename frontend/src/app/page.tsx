import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { publicApi, PublicCategory, PublicListing, PublicLocation } from "@/lib/public-api";

export const revalidate = 180;
export const metadata: Metadata = {
  title: "Bengaluru Professional Directory",
  description: "Explore reviewed professional and event profiles across Bengaluru. Browse localities, view profile galleries, and read clear listing information.",
  alternates: { canonical: "/" },
};

const faqs = [
  { question: "What kind of professionals are listed?", answer: "This directory is for lawful, non-sexual professional and event listings. Every public profile is subject to eligibility, consent, and moderation checks." },
  { question: "How do I browse by Bengaluru locality?", answer: "Open the locations directory and choose an active area to see the profiles listed there." },
  { question: "How are profile photos reviewed?", answer: "Photos are normalized, kept private while pending, and shown publicly only after an administrator approves them." },
  { question: "How can I report a profile or request removal?", answer: "Use the report or takedown form on a profile. Privacy access, correction, and erasure requests can be submitted through the privacy request page." },
];

export default async function HomePage() {
  const [categoryData, locationData, listingData] = await Promise.all([
    publicApi<{ items: PublicCategory[] }>("/categories"),
    publicApi<{ items: PublicLocation[] }>("/locations"),
    publicApi<{ items: PublicListing[] }>("/featured"),
  ]);
  const categories = categoryData?.items || [];
  const locations = locationData?.items || [];
  const listings = listingData?.items || [];
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${base}/#organization`, name: "Saumya Kapoor", url: base, logo: `${base}/icon.svg`, description: "A reviewed directory of lawful, non-sexual professional and event listings." },
      { "@type": "WebSite", "@id": `${base}/#website`, name: "Saumya Kapoor", url: base, inLanguage: "en-IN", publisher: { "@id": `${base}/#organization` } },
      { "@type": "FAQPage", mainEntity: faqs.map(faq => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })) },
    ],
  };

  return <>
    <JsonLd data={structuredData} />
    <SiteHeader />
    <main id="main-content">
      <section className="hero directory-hero">
        <div className="shell hero-content">
          <p className="eyebrow">Bengaluru · Professional directory</p>
          <h1>Find the right professional<br /><span>in your neighbourhood.</span></h1>
          <p className="hero-copy">Browse reviewed profiles for professional and event services across Bengaluru. See clear details, approved photos, and the locality each profile serves.</p>
          <div className="actions">
            <Link className="btn" href="/locations">Browse Bengaluru locations</Link>
            <Link className="btn secondary" href="/categories">Explore categories</Link>
          </div>
          <div className="hero-note"><span aria-hidden="true">✦</span> Consent-led listings · Human photo review · Privacy request support</div>
        </div>
      </section>

      <section className="section shell" id="locations">
        <div className="section-head"><div><p className="eyebrow">Find a nearby profile</p><h2>Browse Bengaluru by locality</h2></div><Link className="text-link" href="/locations">All locations <span aria-hidden="true">→</span></Link></div>
        {locations.length ? <div className="location-grid">
          {locations.slice(0, 20).map(location => <Link className="location-card" key={location.slug} href={`/location/${location.slug}`}>
            <span className="location-pin" aria-hidden="true">⌖</span><span><strong>{location.city}</strong><small>{location.state}, {location.country}</small></span><span className="location-arrow" aria-hidden="true">↗</span>
          </Link>)}
        </div> : <p className="empty-state">Locality listings will appear here when the directory is available.</p>}
      </section>

      {listings.length > 0 && <section className="section shell section-soft">
        <div className="section-head"><div><p className="eyebrow">Reviewed and approved</p><h2>Featured profiles</h2></div><Link className="text-link" href="/categories">Browse all categories <span aria-hidden="true">→</span></Link></div>
        <div className="grid profile-cards">
          {listings.map(item => <article className="tile profile-card" key={item.slug}>
            {item.portfolioMedia?.[0] ? <Image className="profile-card-image" src={item.portfolioMedia[0]} alt={`${item.displayName} portfolio`} width={800} height={600} sizes="(max-width: 650px) 100vw, (max-width: 1000px) 50vw, 33vw" /> : <div className="profile-card-placeholder" aria-hidden="true"><span>SK</span></div>}
            <p className="eyebrow">{item.categoryId?.name || "Professional"}</p><h3>{item.displayName}</h3>
            <p>{item.publicBio.slice(0, 160)}{item.publicBio.length > 160 ? "…" : ""}</p>
            <p className="muted">{item.locationId ? `${item.locationId.city}, ${item.locationId.state}` : "Bengaluru"}</p>
            <Link className="profile-link" href={`/profiles/${item.slug}`}>View profile <span aria-hidden="true">→</span></Link>
          </article>)}
        </div>
      </section>}

      {categories.length > 0 && <section className="section shell" id="categories">
        <div className="section-head"><div><p className="eyebrow">Explore by service</p><h2>Professional categories</h2></div><Link className="text-link" href="/categories">All categories <span aria-hidden="true">→</span></Link></div>
        <div className="grid category-grid">{categories.slice(0, 6).map(item => <Link className="tile category-card" key={item.slug} href={`/category/${item.slug}`}><span className="eyebrow">Directory category</span><h3>{item.name}</h3><p>{item.description || "Browse reviewed professional profiles in this category."}</p><span className="profile-link">Explore profiles <span aria-hidden="true">→</span></span></Link>)}</div>
      </section>}

      <section className="standards-band" id="standards">
        <div className="shell standards-layout"><div><p className="eyebrow">Our standards</p><h2>Clear profiles.<br />Respectful listings.</h2><p>We publish only lawful, non-sexual professional and event listings. Profiles require adult eligibility and explicit consent, and photos stay private until review is complete.</p><Link className="btn secondary" href="/privacy-request">Privacy and removal requests</Link></div>
          <div className="standards-list"><article><span>01</span><div><h3>Consent before publishing</h3><p>Listing eligibility and consent are required before a profile can be approved.</p></div></article><article><span>02</span><div><h3>Photos reviewed by a person</h3><p>Uploaded media is processed safely and remains private until an administrator approves it.</p></div></article><article><span>03</span><div><h3>Report and privacy channels</h3><p>Every profile has a reporting path, and privacy requests have a separate review process.</p></div></article></div>
        </div>
      </section>

      <section className="section shell faq-section">
        <div className="section-head"><div><p className="eyebrow">Helpful information</p><h2>Frequently asked questions</h2></div></div>
        <div className="faq-grid">{faqs.map(faq => <details className="faq-item" key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
      </section>
    </main>
    <SiteFooter />
  </>;
}
