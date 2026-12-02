import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, breadcrumbSchema, JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";

export const revalidate = 180;
export const metadata: Metadata = {
  title: "Journal and Resources",
  description: "Read practical resources and updates about the Bengaluru professional directory and its listing standards.",
  alternates: { canonical: "/articles" },
};

const API = (process.env.API_INTERNAL_URL || "http://localhost:4000").replace(/\/$/, "") + "/api";
type ArticleSummary = { title: string; slug: string; excerpt: string; publishedAt: string; updatedAt: string };

async function getArticles(): Promise<ArticleSummary[]> {
  try {
    const response = await fetch(`${API}/public/articles`, { next: { revalidate: 180 } });
    return response.ok ? ((await response.json()).items as ArticleSummary[]) : [];
  } catch { return []; }
}

export default async function ArticlesPage() {
  const articles = await getArticles();
  const crumbs = [{ name: "Home", href: "/" }, { name: "Journal", href: "/articles" }];
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: "Journal and resources", url: `${base}/articles`,
    mainEntity: { "@type": "ItemList", itemListElement: articles.map((article, index) => ({ "@type": "ListItem", position: index + 1, name: article.title, url: `${base}/articles/${article.slug}` })) },
  };
  return <>
    <JsonLd data={structuredData} /><JsonLd data={breadcrumbSchema(crumbs)} /><SiteHeader />
    <main id="main-content" className="shell public-page directory-page">
      <Breadcrumbs items={crumbs} />
      <p className="eyebrow">Journal</p><h1>Guides and directory updates</h1>
      <p className="page-intro">Helpful information about browsing profiles, listing standards, privacy, and the Bengaluru directory.</p>
      {articles.length ? <div className="grid public-grid article-grid">{articles.map(article => <article className="tile article-card" key={article.slug}>
        <time className="article-date" dateTime={article.publishedAt}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(article.publishedAt))}</time>
        <h2>{article.title}</h2><p>{article.excerpt}</p><Link className="profile-link" href={`/articles/${article.slug}`}>Read article <span aria-hidden="true">→</span></Link>
      </article>)}</div> : <p className="empty-state">No articles have been published yet.</p>}
    </main>
    <SiteFooter />
  </>;
}
