"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API = "/api";
type Article = { _id: string; title: string; slug: string; excerpt: string; body: string; status: string; updatedAt: string };

export default function ContentPage() {
  const router = useRouter();
  const [items, setItems] = useState<Article[]>([]);
  const [role, setRole] = useState("");
  const [form, setForm] = useState({ title: "", excerpt: "", body: "" });
  const [editing, setEditing] = useState<Article | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const load = useCallback(async () => {
    const me = await fetch(`${API}/auth/me`, { credentials: "include" });
    if (!me.ok) { router.replace("/admin/login"); return; }
    setRole((await me.json()).user.role);
    const response = await fetch(`${API}/admin/articles?page=${page}&limit=20`, { credentials: "include" });
    if (response.status === 401) { router.replace("/admin/login"); return; }
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Unable to load articles");
    setItems(data.items || []);
    setPages(data.pagination?.pages || 1);
  }, [page, router]);

  useEffect(() => { void load().catch(error => setNotice(error instanceof Error ? error.message : "Unable to load articles.")); }, [load]);

  function startEdit(item: Article) {
    setEditing(item);
    setForm({ title: item.title, excerpt: item.excerpt || "", body: item.body });
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditing(null);
    setForm({ title: "", excerpt: "", body: "" });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const response = await fetch(editing ? `${API}/admin/articles/${editing._id}` : `${API}/admin/articles`, {
        method: editing ? "PATCH" : "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Could not save article");
      setNotice(editing ? "Article updated and saved as a draft." : "Draft saved.");
      cancelEdit();
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Save failed"); }
    finally { setBusy(false); }
  }

  async function change(item: Article, status: string) {
    setBusy(true); setNotice("");
    try {
      const response = await fetch(`${API}/admin/articles/${item._id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Update failed");
      setNotice(`Article ${status}.`);
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Update failed"); }
    finally { setBusy(false); }
  }

  return <div className="admin-layout">
    <aside className="sidebar"><a className="brand" href="/">SAUMYA KAPOOR</a><a className="side-link" href="/admin">Overview</a><a className="side-link" href="/admin/listings">Listings</a><a className="side-link" href="/admin/taxonomy">Taxonomy</a><a className="side-link active" href="/admin/content">Articles</a><a className="side-link" href="/admin/moderation">Moderation</a><a className="side-link" href="/admin/media">Media review</a><a className="side-link" href="/admin/privacy">Privacy requests</a><a className="side-link" href="/admin/security">Security &amp; MFA</a></aside>
    <main className="admin-main">
      <div className="eyebrow">Content studio</div><h1>Articles</h1><p className="muted">Create, edit, and publish directory guides and updates.</p>
      {notice && <p role="status" className="muted">{notice}</p>}
      <form className="listing-form" onSubmit={save}>
        <h2>{editing ? `Edit: ${editing.title}` : "Create an article"}</h2>
        <label>Title<input required minLength={3} maxLength={160} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>
        <label>Excerpt<input maxLength={320} value={form.excerpt} onChange={event => setForm({ ...form, excerpt: event.target.value })} /></label>
        <label>Article body<textarea required minLength={20} maxLength={30000} rows={10} value={form.body} onChange={event => setForm({ ...form, body: event.target.value })} /></label>
        <div className="media-actions"><button className="btn" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save draft"}</button>{editing && <button type="button" className="btn btn-outline" disabled={busy} onClick={cancelEdit}>Cancel edit</button>}</div>
      </form>
      <h2>Existing articles</h2>
      <div className="table-wrap"><table><thead><tr><th>Title</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead><tbody>{items.length ? items.map(item => <tr key={item._id}><td>{item.title}</td><td>{item.status}</td><td>{new Date(item.updatedAt).toLocaleDateString()}</td><td><button className="text-action" onClick={() => startEdit(item)}>Edit</button>{item.status === "published" ? <button className="text-action" disabled={busy} onClick={() => change(item, "archived")}>Archive</button> : <>{role !== "editor" && <button className="text-action" disabled={busy} onClick={() => change(item, "published")}>Publish</button>}<button className="text-action" disabled={busy} onClick={() => change(item, "draft")}>Draft</button></>}</td></tr>) : <tr><td colSpan={4}>No articles found.</td></tr>}</tbody></table></div>
      {pages > 1 && <nav className="pagination" aria-label="Article pages"><button className="text-action" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>← Previous</button><span>Page {page} of {pages}</span><button className="text-action" disabled={page >= pages} onClick={() => setPage(value => value + 1)}>Next →</button></nav>}
    </main>
  </div>;
}
