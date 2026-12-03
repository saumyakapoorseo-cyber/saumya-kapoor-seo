import type { Metadata } from "next";
import Image from "next/image";
import { ContactActions } from "@/components/contact-actions";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, breadcrumbSchema, JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { publicApi, PublicCategory, PublicListing } from "@/lib/public-api";
import { getProfileImage } from "@/lib/profile-images";

type Result = { category: PublicCategory; items: PublicListing[]; pagination: { page: number; pages: number; total: number } };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await publicApi<Result>(`/categories/${encodeURIComponent(slug)}`);
  if (!data) return { title: "Category not found", robots: { index: false, follow: false } };
  const description = data.category.description || `Browse reviewed ${data.category.name.toLowerCase()} profiles in Bengaluru.`;
  return { title: `${data.category.name} in Bengaluru`, description, alternates: { canonical: `/category/${data.category.slug}` }, openGraph: { title: `${data.category.name} in Bengaluru`, description, type: "website" } };
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = Math.max(1, Number(query.page) || 1);
  const data = await publicApi<Result>(`/categories/${encodeURIComponent(slug)}?page=${page}&limit=24`);
  if (!data) notFound();
  const crumbs = [{ name: "Home", href: "/" }, { name: "Categories", href: "/categories" }, { name: data.category.name, href: `/category/${data.category.slug}` }];
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: `${data.category.name} in Bengaluru`, description: data.category.description || `Reviewed ${data.category.name.toLowerCase()} profiles in Bengaluru.`, url: `${base}/category/${data.category.slug}`,
    mainEntity: { "@type": "ItemList", numberOfItems: data.pagination.total, itemListElement: data.items.map((item, index) => ({ "@type": "ListItem", position: (page - 1) * 24 + index + 1, url: `${base}/profiles/${item.slug}`, name: item.displayName })) },
  };
  return <>
    <JsonLd data={structuredData} /><JsonLd data={breadcrumbSchema(crumbs)} /><SiteHeader />
    <main id="main-content" className="shell public-page directory-page">
      <Breadcrumbs items={crumbs} />
      <p className="eyebrow">Bengaluru companion directory</p><h1>{data.category.name}</h1>
      <p className="page-intro">{data.category.description || `Browse reviewed ${data.category.name.toLowerCase()} profiles in Bengaluru.`}</p>
      <p className="result-count">{data.pagination.total} approved {data.pagination.total === 1 ? "profile" : "profiles"}</p>
      {data.items.length ? <div className="grid public-grid profile-cards">{data.items.map(item => <article className="tile profile-card" key={item.slug}>
        {getProfileImage(item.slug, item.portfolioMedia) ? <Image className="profile-card-image" src={getProfileImage(item.slug, item.portfolioMedia)!} alt={`${item.displayName} portfolio`} width={800} height={600} sizes="(max-width: 650px) 100vw, (max-width: 1000px) 50vw, 33vw" unoptimized /> : <div className="profile-card-placeholder" aria-hidden="true"><span>SK</span></div>}
        <p className="eyebrow">{item.categoryId?.name || data.category.name}</p><h2>{item.displayName}</h2><p>{item.publicBio.slice(0, 180)}{item.publicBio.length > 180 ? "…" : ""}</p>
        <p className="muted">{[item.age ? `${item.age} years` : "", item.locationId ? `${item.locationId.city}, ${item.locationId.state}` : "Bengaluru"].filter(Boolean).join(" · ")}</p><ContactActions phone={item.publicPhone} /><Link className="profile-link" href={`/profiles/${item.slug}`}>View profile <span aria-hidden="true">→</span></Link>
      </article>)}</div> : <p className="empty-state">There are no approved profiles in this category yet.</p>}
      {data.pagination.pages > 1 && <nav className="pagination" aria-label="Profile pages">{page > 1 && <Link href={`/category/${data.category.slug}?page=${page - 1}`}>← Previous</Link>}<span>Page {page} of {data.pagination.pages}</span>{page < data.pagination.pages && <Link href={`/category/${data.category.slug}?page=${page + 1}`}>Next →</Link>}</nav>}
    </main>
    <SiteFooter />
  </>;
}
