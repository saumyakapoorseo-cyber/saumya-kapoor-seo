import Link from "next/link";

const links = [
  { key: "overview", label: "Overview", href: "/admin" },
  { key: "listings", label: "Listings", href: "/admin/listings" },
  { key: "taxonomy", label: "Categories & locations", href: "/admin/taxonomy" },
  { key: "articles", label: "Blog & videos", href: "/admin/content" },
  { key: "moderation", label: "Moderation", href: "/admin/moderation" },
  { key: "reviews", label: "Profile reviews", href: "/admin/reviews" },
  { key: "media", label: "Media review", href: "/admin/media" },
  { key: "gallery", label: "Site gallery", href: "/admin/gallery" },
  { key: "privacy", label: "Privacy requests", href: "/admin/privacy" },
  { key: "security", label: "Security & MFA", href: "/admin/security" },
] as const;

export function AdminSidebar({ active }: { active: (typeof links)[number]["key"] }) {
  return <aside className="sidebar">
    <Link className="brand" href="/">SAUMYA KAPOOR</Link>
    <nav aria-label="Admin navigation">
      {links.map(link => <Link className={`side-link${active === link.key ? " active" : ""}`} href={link.href} key={link.key} aria-current={active === link.key ? "page" : undefined}>{link.label}</Link>)}
    </nav>
  </aside>;
}
