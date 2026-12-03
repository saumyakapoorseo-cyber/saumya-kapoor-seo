import Link from "next/link";
import { SiteFaq } from "@/components/site-faq";

export function SiteHeader() {
  return <header className="topbar">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <div className="shell nav">
      <Link className="brand" href="/">SAUMYA KAPOOR</Link>
      <nav className="navlinks" aria-label="Main navigation">
        <Link href="/locations">Locations</Link>
        <Link href="/categories">Categories</Link>
        <Link href="/articles">Journal</Link>
        <Link href="/#standards">Standards</Link>
      </nav>
      <Link className="btn secondary nav-cta" href="/locations">Explore directory</Link>
    </div>
  </header>;
}

export function SiteFooter() {
  return <><SiteFaq /><footer className="footer"><div className="shell footer-content">
    <span>© {new Date().getFullYear()} Saumya Kapoor · Bengaluru professional directory</span>
    <nav aria-label="Footer navigation"><Link href="/privacy-request">Privacy request</Link><Link href="/sitemap.xml">Sitemap</Link></nav>
    <small>Lawful, non-sexual professional and event listings. Profiles are published only after review.</small>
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
