import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, breadcrumbSchema, JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { publicApi, PublicCategory } from "@/lib/public-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Professional Categories",
  description: "Browse reviewed professional and event profiles by active category in Bengaluru.",
  alternates: { canonical: "/categories" },
};

export default async function CategoriesPage() {
  const data = await publicApi<{ items: PublicCategory[] }>("/categories");
  const categories = data?.items || [];
  const crumbs = [{ name: "Home", href: "/" }, { name: "Categories", href: "/categories" }];
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Professional directory categories",
    description: "Active categories in the Bengaluru professional directory.",
    url: `${base}/categories`,
    mainEntity: { "@type": "ItemList", itemListElement: categories.map((category, index) => ({ "@type": "ListItem", position: index + 1, name: category.name, url: `${base}/category/${category.slug}` })) },
  };
  return <>
    <JsonLd data={structuredData} /><JsonLd data={breadcrumbSchema(crumbs)} />
    <SiteHeader />
    <main id="main-content" className="shell public-page directory-page">
      <Breadcrumbs items={crumbs} />
      <p className="eyebrow">Explore the directory</p><h1>Professional categories</h1>
      <p className="page-intro">Browse active categories for lawful professional and event services. Every public profile must pass eligibility, consent, and moderation checks.</p>
      {categories.length ? <div className="grid public-grid category-grid">{categories.map(category => <Link className="tile category-card" key={category.slug} href={`/category/${category.slug}`}><span className="eyebrow">Directory category</span><h2>{category.name}</h2><p>{category.description || `Explore approved professional profiles in ${category.name}.`}</p><span className="profile-link">View profiles <span aria-hidden="true">→</span></span></Link>)}</div> : <p className="empty-state">No categories are currently available.</p>}
      <p className="directory-note">Looking for a particular area? <Link href="/locations">Browse the Bengaluru locations directory</Link>.</p>
    </main>
    <SiteFooter />
  </>;
}
