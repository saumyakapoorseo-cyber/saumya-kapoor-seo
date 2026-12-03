import Link from "next/link";
import { SiteFaq } from "@/components/site-faq";

export function SiteHeader() {
  return <header className="topbar">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <div className="shell nav">
      <Link className="brand" href="/">SAUMYA KAPOOR</Link>
      <nav className="navlinks" aria-label="Main navigation">
        <Link href="/categories">Categories</Link>
        <Link href="/locations">Locations</Link>
        <Link href="/videos">Videos</Link>
        <Link href="/gallery">Gallery</Link>
        <Link href="/articles">Blog</Link>
        <Link href="/#contact">Contact Us</Link>
        <Link href="/#standards">Standards</Link>
      </nav>
      <Link className="btn secondary nav-cta" href="/#find-profiles">Explore directory</Link>
    </div>
  </header>;
}

export function SiteFooter() {
  return <><SiteFaq /><footer className="footer"><div className="shell footer-content">
    <div className="footer-main">
      <section className="footer-brand"><Link className="brand" href="/">SAUMYA KAPOOR</Link><p>A directory for discovering adult companion and model profiles across Bengaluru, with clear details and approved photos.</p><span className="footer-badge">Adult eligibility and consent required</span></section>
      <nav className="footer-links" aria-label="Explore"><h2>Explore</h2><Link href="/categories">Categories</Link><Link href="/gallery">Gallery</Link><Link href="/videos">Videos</Link><Link href="/articles">Blog</Link></nav>
      <nav className="footer-links" aria-label="Help and information"><h2>Help &amp; information</h2><Link href="/#contact">Contact us</Link><Link href="/#standards">Our standards</Link><Link href="/privacy-request">Privacy requests</Link></nav>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} Saumya Kapoor · Bengaluru companion directory</span><small>For adults. Profiles require adult eligibility and consent.</small></div>
  </div></footer></>;
}

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function Breadcrumbs({ items }: { items: { name: string; href: string }[] }) {
  return <nav className="breadcrumbs" aria-label="Breadcrumb"><ol>
    {items.map((item, index) => <li key={`${item.href}-${item.name}`}>
      {index < items.length - 1 ? <Link href={item.href}>{item.name}</Link> : <span aria-current="page">{item.name}</span>}
    </li>)}
  </ol></nav>;
}

export function breadcrumbSchema(items: { name: string; href: string }[]) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(item.href, base).toString(),
    })),
  };
}
