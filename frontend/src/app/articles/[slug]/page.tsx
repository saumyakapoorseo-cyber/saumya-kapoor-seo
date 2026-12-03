import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs, breadcrumbSchema, JsonLd, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { backendApiUrl } from "@/lib/public-api";

export const dynamic = "force-dynamic";
type Article = { title: string; slug: string; excerpt: string; body: string; publishedAt: string; updatedAt: string };

async function getArticle(slug: string): Promise<Article | null> {
  try {
    const response = await fetch(backendApiUrl(`/api/public/articles/${encodeURIComponent(slug)}`), { next: { revalidate: 180 } });
    if (!response.ok) return null;
    return (await response.json()).item as Article;
  } catch { return null; }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) return { title: "Article not found", robots: { index: false, follow: false } };
  const description = article.excerpt || article.body.replace(/\s+/g, " ").slice(0, 155);
  return { title: article.title, description, alternates: { canonical: `/articles/${article.slug}` }, openGraph: { type: "article", title: article.title, description, publishedTime: article.publishedAt, modifiedTime: article.updatedAt } };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();
  const crumbs = [{ name: "Home", href: "/" }, { name: "Journal", href: "/articles" }, { name: article.title, href: `/articles/${article.slug}` }];
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org", "@type": "Article", headline: article.title, description: article.excerpt || undefined,
    datePublished: article.publishedAt, dateModified: article.updatedAt, mainEntityOfPage: `${base}/articles/${article.slug}`,
    publisher: { "@type": "Organization", name: "Saumya Kapoor", url: base },
  };
  return <>
    <JsonLd data={structuredData} /><JsonLd data={breadcrumbSchema(crumbs)} /><SiteHeader />
    <main id="main-content" className="shell public-page article-page">
      <Breadcrumbs items={crumbs} />
      <article>
        <header className="article-header"><p className="eyebrow">Journal · Bengaluru professional directory</p><h1>{article.title}</h1>{article.excerpt && <p className="page-intro">{article.excerpt}</p>}<time className="article-date" dateTime={article.publishedAt}>Published {new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(article.publishedAt))}</time></header>
        <div className="article-body">{article.body.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
      </article>
    </main>
    <SiteFooter />
  </>;
}
