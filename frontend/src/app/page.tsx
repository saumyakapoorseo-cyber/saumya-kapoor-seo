import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { publicApi, PublicCategory, PublicListing, PublicLocation } from "@/lib/public-api";
import { faqs } from "@/components/site-faq";
import { HomeProfileFilters } from "@/components/home-profile-filters";
import { ContactActions } from "@/components/contact-actions";
import { getProfileImage } from "@/lib/profile-images";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Bengaluru Professional Directory",
  description: "Explore adult companion and model profiles across Bengaluru. Browse localities, view approved photos, and compare clear profile details.",
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [categoryData, locationData, listingData, articleData] = await Promise.all([
    publicApi<{ items: PublicCategory[] }>("/categories"),
    publicApi<{ items: PublicLocation[] }>("/locations"),
    publicApi<{ items: PublicListing[] }>("/featured", 30),
    publicApi<{ items: { title: string; slug: string; excerpt: string; publishedAt: string }[] }>("/articles", 30),
  ]);
  const categories = categoryData?.items || [];
  const locations = locationData?.items || [];
  const listings = listingData?.items || [];
  const articles = articleData?.items || [];
  const contactPhone = process.env.NEXT_PUBLIC_CONTACT_PHONE;
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${base}/#organization`, name: "Saumya Kapoor", url: base, logo: `${base}/icon.svg`, description: "An adult companion and model directory in Bengaluru." },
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
          <div className="hero-copy-column">
            <p className="eyebrow">Bengaluru · Companion directory</p>
            <h1>Good people.<br /><span>Good work.</span></h1>
            <p className="hero-copy">Find a professional who fits your plans. Explore thoughtful profiles, real details, and reviewed photos—all in one place.</p>
            <div className="actions">
              <Link className="btn" href="#find-profiles">Explore profiles <span aria-hidden="true">→</span></Link>
              <Link className="btn secondary" href="/categories">Browse categories</Link>
            </div>
            <div className="hero-note"><span aria-hidden="true">✦</span> People-first profiles · Photos reviewed before publishing</div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
            <div className="hero-art-card hero-art-main"><span className="hero-art-spark">✦</span><small>MADE FOR DISCOVERY</small><strong>Find your<br />next favourite.</strong><span className="hero-art-line" /></div>
            <div className="hero-art-card hero-art-note"><span className="hero-note-icon">✓</span><span><strong>Thoughtfully reviewed</strong><small>Clear details. More confidence.</small></span></div>
            <div className="hero-art-caption">A better way to discover local talent</div>
          </div>
        </div>
      </section>

      <HomeProfileFilters categories={categories} locations={locations} />

      {listings.length > 0 && <section className="section shell section-soft">
        <div className="section-head"><div><p className="eyebrow">Reviewed and approved</p><h2>Browse profiles</h2></div><Link className="text-link" href="/categories">Browse all categories <span aria-hidden="true">→</span></Link></div>
        <div className="grid profile-cards">
          {listings.map(item => <article className="tile profile-card" key={item.slug}>
            {getProfileImage(item.slug, item.portfolioMedia) ? <Image className="profile-card-image" src={getProfileImage(item.slug, item.portfolioMedia)!} alt={`${item.displayName} portfolio`} width={800} height={600} sizes="(max-width: 650px) 100vw, (max-width: 1000px) 50vw, 33vw" unoptimized /> : <div className="profile-card-placeholder" aria-hidden="true"><span>SK</span></div>}
            <p className="eyebrow">{item.categoryId?.name || "Professional"}</p><h3>{item.displayName}</h3>
            <p>{item.publicBio.slice(0, 160)}{item.publicBio.length > 160 ? "…" : ""}</p>
            <p className="muted">{[item.age ? `${item.age} years` : "", item.locationId ? `${item.locationId.city}, ${item.locationId.state}` : "Bengaluru"].filter(Boolean).join(" · ")}</p>
            <ContactActions phone={item.publicPhone} />
            <Link className="profile-link" href={`/profiles/${item.slug}`}>View profile <span aria-hidden="true">→</span></Link>
          </article>)}
        </div>
      </section>}

      <section className="home-companions section shell" aria-labelledby="home-companions-heading">
        <div className="home-companions-intro">
          <p className="eyebrow">Saumya Kapoor · Bangalore</p>
          <h2 id="home-companions-heading">Why choose Saumya Kapoor?</h2>
          <p>Discover companion and model profiles across Bangalore with clear details, approved photos, and direct contact options. Take your time, choose the profile that feels right for you, and agree on plans respectfully.</p>
          <p>Profiles are checked for adult eligibility and consent before publication. Contact a listing by call or WhatsApp where available; conversations happen directly between you and the listed companion.</p>
        </div>

        <div className="home-companion-values">
          <article><span>✓</span><div><h3>Reviewed profiles</h3><p>Adult eligibility and consent are required before a profile is published.</p></div></article>
          <article><span>◈</span><div><h3>Privacy minded</h3><p>Browse privately and share only the information needed when making contact.</p></div></article>
          <article><span>✦</span><div><h3>A diverse selection</h3><p>Explore different styles, personalities, and local profiles around Bangalore.</p></div></article>
          <article><span>♡</span><div><h3>Respect comes first</h3><p>Clear communication and respect for personal boundaries matter.</p></div></article>
          <article><span>⌕</span><div><h3>Easy WhatsApp contact</h3><p>Use WhatsApp or call when those contact options are listed on a profile.</p></div></article>
          <article><span>✧</span><div><h3>Safety and hygiene</h3><p>Discuss expectations and practical details directly before arranging to meet.</p></div></article>
          <article><span>ॐ</span><div><h3>Atithi Devo Bhava</h3><p>We value warmth, courtesy, dignity, and thoughtful hospitality.</p></div></article>
          <article><span>↗</span><div><h3>Direct point of contact</h3><p>Reach out through the contact details shown on each profile.</p></div></article>
        </div>

        <div className="home-companion-stories">
          <article className="tile">
            <p className="eyebrow">A more personal connection</p><h3>Girlfriend-style companionship in Bangalore</h3>
            <p>Explore profiles for warm, attentive companionship. Each listing shares details to help you decide who to contact and what suits your plans.</p>
            <details><summary>Read more</summary><p>Use the listed contact options to discuss availability and arrangements directly. Take time to communicate clearly and confirm practical details before meeting.</p></details>
          </article>
          <article className="tile">
            <p className="eyebrow">Models and companions</p><h3>VIP profiles from Bangalore</h3>
            <p>Browse a varied selection of model and companion profiles across the city, with approved photos and direct contact details where available.</p>
            <details><summary>Read more</summary><p>Filter by age, locality, and category to find profiles that match your preferences, then open a profile for more information.</p></details>
            <Link className="profile-link" href="/categories">Explore categories <span aria-hidden="true">→</span></Link>
          </article>
        </div>
      </section>

      {categories.length > 0 && <section className="section shell" id="categories">
        <div className="section-head"><div><p className="eyebrow">Explore by service</p><h2>Professional categories</h2></div><Link className="text-link" href="/categories">All categories <span aria-hidden="true">→</span></Link></div>
        <div className="grid category-grid">{categories.map(item => <Link className="tile category-card" key={item.slug} href={`/category/${item.slug}`}><span className="eyebrow">Directory category</span><h3>{item.name}</h3><p>{item.description || "Browse reviewed professional profiles in this category."}</p><span className="profile-link">Explore profiles <span aria-hidden="true">→</span></span></Link>)}</div>
      </section>}

      {articles.length > 0 && <section className="section shell home-journal" aria-labelledby="home-journal-heading">
        <div className="section-head"><div><p className="eyebrow">Ideas and updates</p><h2 id="home-journal-heading">From the journal</h2></div><Link className="text-link" href="/articles">All articles <span aria-hidden="true">→</span></Link></div>
        <div className="grid home-journal-grid">{articles.slice(0, 3).map(article => <article className="tile home-journal-card" key={article.slug}>
          <time className="muted" dateTime={article.publishedAt}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(article.publishedAt))}</time>
          <h3>{article.title}</h3><p>{article.excerpt}</p><Link className="profile-link" href={`/articles/${article.slug}`}>Read article <span aria-hidden="true">→</span></Link>
        </article>)}</div>
      </section>}

      <section className="section shell home-guide">
        <div className="section-head"><div><p className="eyebrow">Browse with confidence</p><h2>Find a profile with the details that matter</h2></div></div>
        <p className="page-intro">Start with the service you need or the part of Bengaluru that works for you. Each profile brings the key details together so you can decide what to explore next.</p>
        <div className="grid">
          <article className="tile"><h3>Choose a category</h3><p>Explore companion and model categories, then compare approved profiles in the area you have in mind.</p><Link className="profile-link" href="/categories">Browse categories <span aria-hidden="true">→</span></Link></article>
          <article className="tile"><h3>Filter your search</h3><p>Choose an age range, city, and professional category to narrow the directory to profiles that fit your needs.</p><Link className="profile-link" href="#find-profiles">Find a professional <span aria-hidden="true">→</span></Link></article>
          <article className="tile"><h3>Review profile details</h3><p>Read the public information and view approved portfolio photos. Use the report or privacy channels if something needs attention.</p><Link className="profile-link" href="/privacy-request">Privacy support <span aria-hidden="true">→</span></Link></article>
        </div>
      </section>

      <section className="standards-band" id="standards">
        <div className="shell standards-layout"><div><p className="eyebrow">Our standards</p><h2>Clear profiles.<br />Respectful listings.</h2><p>Profiles require adult eligibility and explicit consent. We prioritize privacy, respectful communication, and clear listing details.</p><Link className="btn secondary" href="/privacy-request">Privacy and removal requests</Link></div>
          <div className="standards-list"><article><span>01</span><div><h3>Consent before publishing</h3><p>Listing eligibility and consent are required before a profile can be approved.</p></div></article><article><span>02</span><div><h3>Approved profile photos</h3><p>Only approved photos are displayed on public profiles.</p></div></article><article><span>03</span><div><h3>Report and privacy channels</h3><p>Every profile has a reporting option, and privacy requests can be submitted through the privacy centre.</p></div></article></div>
        </div>
      </section>

      <section className="section shell home-contact" id="contact" aria-labelledby="home-contact-heading">
        <div><p className="eyebrow">We’re here to help</p><h2 id="home-contact-heading">Contact us</h2><p>For questions about a professional listing, use the contact buttons shown on that profile. For privacy, correction, or removal requests, contact our review team.</p></div>
        <div className="home-contact-actions"><Link className="btn secondary" href="#find-profiles">Find a professional</Link><Link className="btn" href="/privacy-request">Contact the review team</Link>{contactPhone && <ContactActions phone={contactPhone} />}</div>
      </section>

    </main>
    <section className="home-cta" aria-labelledby="home-cta-heading">
      <div className="shell home-cta-content">
        <p className="eyebrow">Your next step</p>
        <h2 id="home-cta-heading">Explore Bengaluru’s companion directory</h2>
        <p>Browse reviewed profiles by service or locality, with clear information and approved photos.</p>
        <div className="actions"><Link className="btn" href="#find-profiles">Find a professional</Link><Link className="btn secondary" href="/articles">Read the journal</Link></div>
      </div>
    </section>
    <SiteFooter />
  </>;
}
