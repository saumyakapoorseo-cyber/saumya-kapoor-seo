"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { ContactActions } from "@/components/contact-actions";
import type { PublicCategory, PublicLocation, PublicListing } from "@/lib/public-api";
import { getProfileImage } from "@/lib/profile-images";

type SearchResponse = { items: PublicListing[]; pagination: { total: number } };

export function HomeProfileFilters({ categories, locations }: { categories: PublicCategory[]; locations: PublicLocation[] }) {
  const [items, setItems] = useState<PublicListing[] | null>(null);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    const values = new FormData(event.currentTarget);
    const query = new URLSearchParams();
    for (const key of ["city", "category", "q"]) {
      const value = String(values.get(key) || "");
      if (value) query.set(key, value);
    }
    const ageRange = String(values.get("age") || "");
    if (ageRange) {
      const [minAge, maxAge] = ageRange.split("-");
      query.set("minAge", minAge);
      query.set("maxAge", maxAge);
    }
    query.set("limit", "48");
    try {
      const response = await fetch(`/api/public/profiles/search?${query.toString()}`);
      const data = await response.json() as SearchResponse;
      if (!response.ok) throw new Error((data as unknown as { error?: string }).error || "Could not search profiles");
      setItems(data.items || []);
      setTotal(data.pagination?.total || 0);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not search profiles");
    } finally { setBusy(false); }
  }

  return <>
    <section className="home-filter-section shell" id="find-profiles" aria-labelledby="home-filter-title">
      <div className="home-filter-heading"><p className="eyebrow">A better way to browse</p><h2 id="home-filter-title">Find a professional that fits</h2><p>Filter reviewed profiles by age, city, and category.</p></div>
      <form className="home-filter-form" onSubmit={search}>
        <label>Age range<select name="age"><option value="">Any age</option><option value="18-24">18–24</option><option value="25-34">25–34</option><option value="35-44">35–44</option><option value="45-100">45+</option></select></label>
        <label>City<select name="city"><option value="">All cities</option>{locations.map(location => <option key={location.slug} value={location.slug}>{location.city}, {location.state}</option>)}</select></label>
        <label>Category<select name="category"><option value="">All categories</option>{categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>
        <label>Profile name<input type="search" name="q" placeholder="Search names" /></label>
        <div className="home-filter-actions"><button className="btn" disabled={busy}>{busy ? "Searching…" : "Show profiles"}</button><button className="text-action" type="reset" onClick={() => { setItems(null); setTotal(0); setNotice(""); }}>Clear filters</button></div>
      </form>
      {notice && <p className="muted" role="status">{notice}</p>}
    </section>
    {items && <section className="shell filter-results" aria-live="polite">
      <div className="section-head"><div><p className="eyebrow">Matching profiles</p><h2>{total} {total === 1 ? "result" : "results"}</h2></div></div>
      {items.length ? <div className="grid profile-cards">{items.map(item => <article className="tile profile-card" key={item.slug}>
        {getProfileImage(item.slug, item.portfolioMedia) ? <Image className="profile-card-image" src={getProfileImage(item.slug, item.portfolioMedia)!} alt={`${item.displayName} portfolio`} width={800} height={600} sizes="(max-width: 650px) 100vw, (max-width: 1000px) 50vw, 33vw" unoptimized /> : <div className="profile-card-placeholder" aria-hidden="true"><span>{item.displayName.slice(0, 1)}</span></div>}
        <p className="eyebrow">{item.categoryId?.name || "Professional"}</p><h3>{item.displayName}</h3>
        <p>{item.publicBio.slice(0, 150)}{item.publicBio.length > 150 ? "…" : ""}</p>
        <p className="muted">{[item.age ? `${item.age} years` : "", item.locationId ? `${item.locationId.city}, ${item.locationId.state}` : ""].filter(Boolean).join(" · ")}</p>
        <ContactActions phone={item.publicPhone} />
        <Link className="profile-link" href={`/profiles/${item.slug}`}>View profile <span aria-hidden="true">→</span></Link>
      </article>)}</div> : <p className="empty-state">No profiles match those filters. Try a wider age range or another city.</p>}
    </section>}
  </>;
}
